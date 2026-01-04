import { Effect } from "effect";
import type {
  StorageAdapter,
  EffectStorageAdapter,
  CreateRunInput,
  UpdateRunInput,
  ListRunsOptions,
  LogLevel,
} from "./types";
import { StorageError, RunNotFoundError } from "./errors";

/**
 * Wrap a Promise-based StorageAdapter into an Effect-based EffectStorageAdapter
 */
export function wrapStorageAdapter(
  adapter: StorageAdapter
): EffectStorageAdapter {
  const wrapWithStorageError = <A>(
    operation: string,
    promise: () => Promise<A>
  ): Effect.Effect<A, StorageError> =>
    Effect.tryPromise({
      try: promise,
      catch: (cause) => new StorageError({ operation, cause }),
    });

  return {
    createRun: (input: CreateRunInput) =>
      wrapWithStorageError("createRun", () => adapter.createRun(input)),

    updateRun: (runId: string, updates: UpdateRunInput) =>
      Effect.gen(function* () {
        const result = yield* Effect.tryPromise({
          try: () => adapter.updateRun(runId, updates),
          catch: (cause) => {
            // Check if it's a "not found" error
            if (cause instanceof Error && cause.message.includes("not found")) {
              return new RunNotFoundError({ runId });
            }
            return new StorageError({ operation: "updateRun", cause });
          },
        });
        return result;
      }),

    getRun: (runId: string) =>
      wrapWithStorageError("getRun", () => adapter.getRun(runId)),

    listRuns: (taskId: string, options?: ListRunsOptions) =>
      wrapWithStorageError("listRuns", () => adapter.listRuns(taskId, options)),

    acquireLock: (runId: string, timeout: number) =>
      wrapWithStorageError("acquireLock", () =>
        adapter.acquireLock(runId, timeout)
      ),

    renewLock: (runId: string, timeout: number) =>
      wrapWithStorageError("renewLock", () =>
        adapter.renewLock(runId, timeout)
      ),

    releaseLock: (runId: string) =>
      wrapWithStorageError("releaseLock", () => adapter.releaseLock(runId)),

    getZombieRuns: (taskIds: string[]) =>
      wrapWithStorageError("getZombieRuns", () =>
        adapter.getZombieRuns(taskIds)
      ),

    hasActiveRun: (taskId: string) =>
      wrapWithStorageError("hasActiveRun", () => adapter.hasActiveRun(taskId)),

    appendLog: (
      runId: string,
      level: LogLevel,
      message: string,
      data?: Record<string, unknown>
    ) =>
      wrapWithStorageError("appendLog", () =>
        adapter.appendLog(runId, level, message, data)
      ),

    getLogs: (runId: string, options?: { limit?: number; offset?: number }) =>
      wrapWithStorageError("getLogs", () => adapter.getLogs(runId, options)),
  };
}
