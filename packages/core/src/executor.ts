import { Effect } from "effect";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type {
  TaskDefinition,
  Run,
  StorageAdapter,
  EffectStorageAdapter,
  TaskLogger,
  LogLevel,
  TaskState,
} from "./types";

/**
 * Type alias for any task definition variant
 * Using a more permissive type to allow all TaskDefinition variants
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

// Re-export for use in tests and other modules
export type { AnyTaskDefinition };
import {
  RunNotFoundError,
  LockAcquisitionError,
  ParamsValidationError,
  InvalidStateError,
  OverlapError,
  TaskExecutionError,
  StorageError,
  type StartRunError,
  type ExecuteError,
  type PauseError,
  type ResumeError,
  type CancelError,
} from "./errors";
import { wrapStorageAdapter } from "./storage-effect";

// ============================================================================
// Executor Types
// ============================================================================

export interface ExecutorConfig {
  storage: StorageAdapter;
  /**
   * Default lock timeout in seconds (default: 300 = 5 minutes)
   */
  defaultLockTimeout?: number;
  /**
   * How often to renew the lock during batch processing (default: every batch)
   */
  renewLockEveryBatch?: boolean;
}

export interface StartRunOptions {
  params?: unknown;
  lockTimeout?: number;
}

export interface ExecuteResult {
  run: Run;
  completed: boolean;
  itemsProcessed: number;
  error?: Error;
}

// ============================================================================
// Logger Factory
// ============================================================================

function createLogger(
  storage: EffectStorageAdapter,
  runId: string
): TaskLogger {
  const log = (
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>
  ) => {
    // Fire and forget - don't block on logging
    Effect.runPromise(
      storage.appendLog(runId, level, message, data).pipe(
        Effect.catchAll((err) => {
          console.error(`Failed to append log for run ${runId}:`, err);
          return Effect.void;
        })
      )
    );
  };

  return {
    debug: (message, data) => log("debug", message, data),
    info: (message, data) => log("info", message, data),
    warn: (message, data) => log("warn", message, data),
    error: (message, data) => log("error", message, data),
  };
}

// ============================================================================
// Validation
// ============================================================================

function validateParams<T>(
  schema: StandardSchemaV1<T> | undefined,
  params: unknown
): Effect.Effect<T, ParamsValidationError> {
  if (!schema) {
    return Effect.succeed(params as T);
  }

  return Effect.gen(function* () {
    const validateResult = schema["~standard"].validate(params);
    const result = yield* Effect.promise(() => Promise.resolve(validateResult));

    if (result.issues) {
      return yield* Effect.fail(
        new ParamsValidationError({
          message: "Invalid params",
          issues: result.issues.map((issue) => ({
            path: issue.path
              ?.map((p) => (typeof p === "object" ? p.key : p))
              .join("."),
            message: issue.message,
          })),
        })
      );
    }

    return result.value as T;
  });
}

// ============================================================================
// Effect-based Executor Implementation
// ============================================================================

/**
 * Task executor handles running maintenance tasks with:
 * - Lock management and lease renewal
 * - Cursor persistence for resumability
 * - Progress tracking
 * - Error handling
 *
 * Uses Effect internally for structured concurrency and error handling
 */
export class TaskExecutor {
  private config: Required<Omit<ExecutorConfig, "storage">> & {
    storage: StorageAdapter;
  };
  private effectStorage: EffectStorageAdapter;

  constructor(config: ExecutorConfig) {
    this.config = {
      storage: config.storage,
      defaultLockTimeout: config.defaultLockTimeout ?? 300,
      renewLockEveryBatch: config.renewLockEveryBatch ?? true,
    };
    this.effectStorage = wrapStorageAdapter(config.storage);
  }

  /**
   * Get the storage adapter
   * Useful for direct database access in UI components
   */
  get storage(): StorageAdapter {
    return this.config.storage;
  }

  // ==========================================================================
  // Effect-based API
  // ==========================================================================

  /**
   * Start a new run for a task.
   * Returns an Effect that can fail with StartRunError (OverlapError, ParamsValidationError, etc.)
   */
  startRunEffect(
    task: AnyTaskDefinition,
    options?: StartRunOptions
  ): Effect.Effect<Run, StartRunError> {
    const {
      params = {},
      lockTimeout = task.lockTimeout ?? this.config.defaultLockTimeout,
    } = options ?? {};
    const storage = this.effectStorage;

    return Effect.gen(function* () {
      // Validate params
      const validatedParams = yield* validateParams(task.paramsSchema, params);

      // Check for overlap if configured
      if (task.preventOverlap) {
        const hasActive = yield* storage.hasActiveRun(task.id);
        if (hasActive) {
          return yield* Effect.fail(new OverlapError({ taskId: task.id }));
        }
      }

      // Create the run
      const run = yield* storage.createRun({
        taskId: task.id,
        params: validatedParams,
        lockTimeout,
      });

      return run;
    });
  }

  /**
   * Execute a run (or continue an interrupted run).
   * Returns an Effect that can fail with ExecuteError (LockAcquisitionError, TaskExecutionError, etc.)
   */
  executeEffect(
    task: AnyTaskDefinition,
    run: Run
  ): Effect.Effect<ExecuteResult, ExecuteError> {
    const storage = this.effectStorage;
    const config = this.config;

    return Effect.gen(function* () {
      const currentRun = run;

      // Acquire lock
      const lockAcquired = yield* storage.acquireLock(
        currentRun.id,
        currentRun.lockTimeout
      );
      if (!lockAcquired) {
        return yield* Effect.fail(
          new LockAcquisitionError({ runId: currentRun.id })
        );
      }

      // Create logger
      const logger = createLogger(storage, currentRun.id);

      // Use Scope for resource cleanup (releasing lock)
      const result = yield* Effect.acquireRelease(
        Effect.succeed(currentRun.id),
        (runId) =>
          storage.releaseLock(runId).pipe(
            Effect.catchAll(() => Effect.void) // Ignore errors on release
          )
      ).pipe(
        Effect.flatMap(() =>
          executeWithLock(task, currentRun, storage, config, logger)
        ),
        Effect.scoped
      );

      return result;
    });
  }

  /**
   * Pause a running task.
   * Returns an Effect that can fail with PauseError (RunNotFoundError, InvalidStateError, etc.)
   */
  pauseEffect(runId: string): Effect.Effect<Run, PauseError> {
    const storage = this.effectStorage;

    return Effect.gen(function* () {
      const run = yield* storage.getRun(runId);
      if (!run) {
        return yield* Effect.fail(new RunNotFoundError({ runId }));
      }

      if (run.state !== "running") {
        return yield* Effect.fail(
          new InvalidStateError({
            runId,
            currentState: run.state,
            operation: "pause",
          })
        );
      }

      return yield* storage.updateRun(runId, { state: "paused" });
    });
  }

  /**
   * Resume a paused or interrupted task.
   * Returns an Effect that can fail with ResumeError (RunNotFoundError, InvalidStateError, etc.)
   */
  resumeEffect(
    task: AnyTaskDefinition,
    runId: string
  ): Effect.Effect<ExecuteResult, ResumeError> {
    const storage = this.effectStorage;
    const self = this;

    return Effect.gen(function* () {
      const run = yield* storage.getRun(runId);
      if (!run) {
        return yield* Effect.fail(new RunNotFoundError({ runId }));
      }

      const resumableStates: TaskState[] = ["paused", "interrupted"];
      if (!resumableStates.includes(run.state)) {
        return yield* Effect.fail(
          new InvalidStateError({
            runId,
            currentState: run.state,
            operation: "resume",
          })
        );
      }

      // Set back to pending before executing
      const updatedRun = yield* storage.updateRun(runId, { state: "pending" });

      return yield* self.executeEffect(task, updatedRun);
    });
  }

  /**
   * Cancel a task.
   * Returns an Effect that can fail with CancelError (RunNotFoundError, InvalidStateError, etc.)
   */
  cancelEffect(runId: string): Effect.Effect<Run, CancelError> {
    const storage = this.effectStorage;

    return Effect.gen(function* () {
      const run = yield* storage.getRun(runId);
      if (!run) {
        return yield* Effect.fail(new RunNotFoundError({ runId }));
      }

      const cancellableStates: TaskState[] = [
        "pending",
        "running",
        "paused",
        "interrupted",
      ];
      if (!cancellableStates.includes(run.state)) {
        return yield* Effect.fail(
          new InvalidStateError({
            runId,
            currentState: run.state,
            operation: "cancel",
          })
        );
      }

      yield* storage.releaseLock(runId);
      return yield* storage.updateRun(runId, {
        state: "cancelled",
        completedAt: new Date(),
      });
    });
  }

  /**
   * Resume all zombie runs for the given tasks.
   * Returns an Effect that can fail with StorageError.
   */
  resumeZombiesEffect(
    tasks: Map<string, AnyTaskDefinition>
  ): Effect.Effect<ExecuteResult[], StorageError> {
    const storage = this.effectStorage;
    const self = this;

    return Effect.gen(function* () {
      const taskIds = Array.from(tasks.keys());
      const zombies = yield* storage.getZombieRuns(taskIds);

      const results: ExecuteResult[] = [];

      for (const zombie of zombies) {
        const task = tasks.get(zombie.taskId);
        if (!task) {
          continue;
        }

        // Mark as interrupted first
        yield* storage.updateRun(zombie.id, { state: "interrupted" }).pipe(
          Effect.catchAll(() => Effect.succeed(zombie)) // Ignore errors
        );

        const result = yield* self.resumeEffect(task, zombie.id).pipe(
          Effect.catchAll((error) => {
            const errorObj =
              error instanceof Error
                ? error
                : "message" in (error as object)
                ? new Error((error as { message: string }).message)
                : new Error(String(error));
            return Effect.succeed({
              run: zombie,
              completed: false,
              itemsProcessed: 0,
              error: errorObj,
            });
          })
        );

        results.push(result);
      }

      return results;
    });
  }

  // ==========================================================================
  // Promise-based API (throws on error)
  // ==========================================================================

  /**
   * Start a new run for a task.
   * @throws StartRunError on failure (OverlapError, ParamsValidationError, etc.)
   */
  async startRun(
    task: AnyTaskDefinition,
    options?: StartRunOptions
  ): Promise<Run> {
    return Effect.runPromise(this.startRunEffect(task, options));
  }

  /**
   * Execute a run (or continue an interrupted run).
   * @throws ExecuteError on failure (LockAcquisitionError, TaskExecutionError, etc.)
   */
  async execute(task: AnyTaskDefinition, run: Run): Promise<ExecuteResult> {
    return Effect.runPromise(this.executeEffect(task, run));
  }

  /**
   * Pause a running task.
   * @throws PauseError on failure (RunNotFoundError, InvalidStateError, etc.)
   */
  async pause(runId: string): Promise<Run> {
    return Effect.runPromise(this.pauseEffect(runId));
  }

  /**
   * Resume a paused or interrupted task.
   * @throws ResumeError on failure (RunNotFoundError, InvalidStateError, etc.)
   */
  async resume(task: AnyTaskDefinition, runId: string): Promise<ExecuteResult> {
    return Effect.runPromise(this.resumeEffect(task, runId));
  }

  /**
   * Cancel a task.
   * @throws CancelError on failure (RunNotFoundError, InvalidStateError, etc.)
   */
  async cancel(runId: string): Promise<Run> {
    return Effect.runPromise(this.cancelEffect(runId));
  }

  /**
   * Resume all zombie runs for the given tasks.
   * @throws StorageError on failure
   */
  async resumeZombies(
    tasks: Map<string, AnyTaskDefinition>
  ): Promise<ExecuteResult[]> {
    return Effect.runPromise(this.resumeZombiesEffect(tasks));
  }
}

// ============================================================================
// Internal: Execute with Lock
// ============================================================================

function executeWithLock(
  task: AnyTaskDefinition,
  initialRun: Run,
  storage: EffectStorageAdapter,
  config: { renewLockEveryBatch: boolean },
  logger: TaskLogger
): Effect.Effect<ExecuteResult, ExecuteError> {
  return Effect.gen(function* () {
    let currentRun = initialRun;
    let itemsProcessed = 0;

    // Update state to running
    currentRun = yield* storage.updateRun(currentRun.id, {
      state: "running",
      startedAt: currentRun.startedAt ?? new Date(),
    });

    logger.info("Run started", { taskId: task.id, runId: currentRun.id });

    // Handle no-collection tasks
    if (!task.collection) {
      yield* Effect.tryPromise({
        try: () =>
          (
            task.process as (ctx: {
              params: unknown;
              logger: TaskLogger;
              signal: AbortSignal;
            }) => Promise<void>
          )({
            params: currentRun.params,
            logger,
            signal: new AbortController().signal,
          }),
        catch: (cause) =>
          new TaskExecutionError({ runId: currentRun.id, cause }),
      });

      currentRun = yield* storage.updateRun(currentRun.id, {
        state: "completed",
        completedAt: new Date(),
        tickCount: 1,
        tickTotal: 1,
      });

      logger.info("Run completed", { taskId: task.id, runId: currentRun.id });

      return { run: currentRun, completed: true, itemsProcessed: 1 };
    }

    // Collection-based execution loop
    let cursor = currentRun.cursor;
    let hasMore = true;

    while (hasMore) {
      // Check for pause/cancel
      const freshRun = yield* storage.getRun(currentRun.id);
      if (!freshRun) {
        return yield* Effect.fail(
          new RunNotFoundError({ runId: currentRun.id })
        );
      }

      if (freshRun.state === "paused") {
        logger.info("Run paused", { taskId: task.id, runId: currentRun.id });
        return { run: freshRun, completed: false, itemsProcessed };
      }

      if (freshRun.state === "cancelled") {
        logger.info("Run cancelled", { taskId: task.id, runId: currentRun.id });
        return { run: freshRun, completed: false, itemsProcessed };
      }

      // Check throttle condition
      if (task.throttle) {
        const shouldThrottle = yield* Effect.promise(() =>
          task.throttle!.condition()
        );
        if (shouldThrottle) {
          logger.info("Throttling", { backoff: task.throttle.backoff });
          yield* Effect.sleep(task.throttle.backoff);
        }
      }

      // Fetch next batch
      const collectionResult = yield* Effect.tryPromise({
        try: () =>
          task.collection!({
            params: currentRun.params,
            cursor,
            logger,
            signal: new AbortController().signal,
          }),
        catch: (cause) =>
          new TaskExecutionError({ runId: currentRun.id, cause }),
      });

      const { items, nextCursor } = collectionResult;

      if (items.length === 0) {
        hasMore = false;
        continue;
      }

      // Process each item
      for (const item of items) {
        yield* Effect.tryPromise({
          try: () =>
            (
              task.process as (ctx: {
                item: unknown;
                params: unknown;
                logger: TaskLogger;
                signal: AbortSignal;
              }) => Promise<void>
            )({
              item,
              params: currentRun.params,
              logger,
              signal: new AbortController().signal,
            }),
          catch: (cause) =>
            new TaskExecutionError({ runId: currentRun.id, cause }),
        });
        itemsProcessed++;
      }

      // Update cursor and progress
      cursor = nextCursor as string | null;
      currentRun = yield* storage.updateRun(currentRun.id, {
        cursor,
        tickCount: currentRun.tickCount + items.length,
      });

      // Renew lock after each batch
      if (config.renewLockEveryBatch) {
        const renewed = yield* storage.renewLock(
          currentRun.id,
          currentRun.lockTimeout
        );
        if (!renewed) {
          logger.warn("Failed to renew lock, interrupting run");
          currentRun = yield* storage.updateRun(currentRun.id, {
            state: "interrupted",
          });
          return { run: currentRun, completed: false, itemsProcessed };
        }
      }

      // Check if there's more to process
      hasMore = nextCursor !== null;
    }

    // All done!
    currentRun = yield* storage.updateRun(currentRun.id, {
      state: "completed",
      completedAt: new Date(),
    });

    logger.info("Run completed", {
      taskId: task.id,
      runId: currentRun.id,
      itemsProcessed,
    });

    return { run: currentRun, completed: true, itemsProcessed };
  }).pipe(
    Effect.catchTag("TaskExecutionError", (error) =>
      Effect.gen(function* () {
        logger.error("Run failed", {
          error: error.message,
          stack: error.stack,
        });

        const failedRun = yield* storage.updateRun(initialRun.id, {
          state: "failed",
          errorMessage: error.message,
          errorStack: error.stack ?? null,
          completedAt: new Date(),
        });

        return {
          run: failedRun,
          completed: false,
          itemsProcessed: 0,
          error:
            error.cause instanceof Error
              ? error.cause
              : new Error(String(error.cause)),
        };
      })
    )
  );
}

/**
 * Create a new task executor
 */
export function createExecutor(config: ExecutorConfig): TaskExecutor {
  return new TaskExecutor(config);
}
