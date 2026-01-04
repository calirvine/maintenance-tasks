import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
} from "@effect/vitest";
import { Effect } from "effect";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { createDrizzleMySqlAdapter } from "@ts-maintenance-tasks/adapter-drizzle-mysql";
import {
  defineTask,
  createExecutor,
  OverlapError,
  InvalidStateError,
  type StorageAdapter,
} from "@ts-maintenance-tasks/core";
import {
  createSimpleTask,
  createCollectionTask,
  createNonOverlappingTask,
  generateTestItems,
  sleep,
} from "../utils/test-helpers";

// Database connection
let connection: mysql.Connection;
let db: ReturnType<typeof drizzle>;
let storage: StorageAdapter;

const DATABASE_CONFIG = {
  host: process.env.MYSQL_HOST || "localhost",
  port: parseInt(process.env.MYSQL_PORT || "3306"),
  user: process.env.MYSQL_USER || "test",
  password: process.env.MYSQL_PASSWORD || "test",
  database: process.env.MYSQL_DATABASE || "maintenance_tasks_test",
};

describe("MySQL Adapter Integration Tests", () => {
  beforeAll(async () => {
    // Connect to database
    connection = await mysql.createConnection(DATABASE_CONFIG);
    db = drizzle(connection);

    // Create tables
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS maintenance_runs (
        id VARCHAR(36) PRIMARY KEY,
        task_id VARCHAR(255) NOT NULL,
        state VARCHAR(50) NOT NULL,
        params JSON,
        cursor TEXT,
        tick_count INT DEFAULT 0 NOT NULL,
        tick_total INT,
        locked_at TIMESTAMP NULL,
        lock_timeout INT NOT NULL,
        error_message TEXT,
        error_stack TEXT,
        started_at TIMESTAMP NULL,
        completed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_task_id (task_id),
        INDEX idx_state (state),
        INDEX idx_task_state (task_id, state)
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS maintenance_logs (
        id VARCHAR(36) PRIMARY KEY,
        run_id VARCHAR(36) NOT NULL,
        level VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        data JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        INDEX idx_run_id (run_id),
        INDEX idx_run_created (run_id, created_at)
      )
    `);

    // Create adapter
    storage = createDrizzleMySqlAdapter({ db });
  });

  afterAll(async () => {
    // Drop tables
    await connection.execute("DROP TABLE IF EXISTS maintenance_logs");
    await connection.execute("DROP TABLE IF EXISTS maintenance_runs");
    await connection.end();
  });

  beforeEach(async () => {
    // Clean tables before each test
    await connection.execute("DELETE FROM maintenance_logs");
    await connection.execute("DELETE FROM maintenance_runs");
  });

  // ============================================================================
  // Basic CRUD Tests
  // ============================================================================

  describe("Run CRUD Operations", () => {
    it.effect("creates and retrieves a run", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "test-task",
            params: { foo: "bar" },
            lockTimeout: 300,
          })
        );

        expect(run.taskId).toBe("test-task");
        expect(run.state).toBe("pending");
        expect(run.params).toEqual({ foo: "bar" });
        expect(run.lockTimeout).toBe(300);
        expect(run.cursor).toBeNull();
        expect(run.tickCount).toBe(0);

        const retrieved = yield* Effect.promise(() => storage.getRun(run.id));
        expect(retrieved).toBeDefined();
        expect(retrieved!.id).toBe(run.id);
        expect(retrieved!.params).toEqual({ foo: "bar" });
      })
    );

    it.effect("updates a run", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "test-task",
            params: {},
            lockTimeout: 300,
          })
        );

        const updated = yield* Effect.promise(() =>
          storage.updateRun(run.id, {
            state: "running",
            cursor: "cursor-123",
            tickCount: 5,
          })
        );

        expect(updated.state).toBe("running");
        expect(updated.cursor).toBe("cursor-123");
        expect(updated.tickCount).toBe(5);
      })
    );

    it.effect("lists runs by taskId", () =>
      Effect.gen(function* () {
        yield* Effect.promise(() =>
          storage.createRun({ taskId: "task-a", params: {}, lockTimeout: 300 })
        );
        yield* Effect.promise(() =>
          storage.createRun({ taskId: "task-a", params: {}, lockTimeout: 300 })
        );
        yield* Effect.promise(() =>
          storage.createRun({ taskId: "task-b", params: {}, lockTimeout: 300 })
        );

        const runsA = yield* Effect.promise(() => storage.listRuns("task-a"));
        const runsB = yield* Effect.promise(() => storage.listRuns("task-b"));

        expect(runsA).toHaveLength(2);
        expect(runsB).toHaveLength(1);
      })
    );

    it.effect("returns null for non-existent run", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.getRun("non-existent-id")
        );
        expect(run).toBeNull();
      })
    );
  });

  // ============================================================================
  // Lock Tests
  // ============================================================================

  describe("Lock Operations", () => {
    it.effect("acquires and releases locks", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({ taskId: "test", params: {}, lockTimeout: 300 })
        );

        const acquired = yield* Effect.promise(() =>
          storage.acquireLock(run.id, 300)
        );
        expect(acquired).toBe(true);

        const second = yield* Effect.promise(() =>
          storage.acquireLock(run.id, 300)
        );
        expect(second).toBe(false);

        yield* Effect.promise(() => storage.releaseLock(run.id));

        const third = yield* Effect.promise(() =>
          storage.acquireLock(run.id, 300)
        );
        expect(third).toBe(true);
      })
    );

    it.effect("renews an existing lock", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({ taskId: "test", params: {}, lockTimeout: 300 })
        );

        yield* Effect.promise(() => storage.acquireLock(run.id, 300));

        const before = yield* Effect.promise(() => storage.getRun(run.id));
        const originalLockedAt = before!.lockedAt!.getTime();

        yield* Effect.promise(() => sleep(50));

        const renewed = yield* Effect.promise(() =>
          storage.renewLock(run.id, 300)
        );
        expect(renewed).toBe(true);

        const after = yield* Effect.promise(() => storage.getRun(run.id));
        expect(after!.lockedAt!.getTime()).toBeGreaterThanOrEqual(
          originalLockedAt
        );
      })
    );

    it.effect("cannot renew a non-existent lock", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({ taskId: "test", params: {}, lockTimeout: 300 })
        );

        const renewed = yield* Effect.promise(() =>
          storage.renewLock(run.id, 300)
        );
        expect(renewed).toBe(false);
      })
    );

    it.effect("acquires expired locks", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({ taskId: "test", params: {}, lockTimeout: 1 })
        );

        yield* Effect.promise(() => storage.acquireLock(run.id, 1));
        yield* Effect.promise(() => sleep(1500));

        const acquired = yield* Effect.promise(() =>
          storage.acquireLock(run.id, 300)
        );
        expect(acquired).toBe(true);
      })
    );
  });

  // ============================================================================
  // Zombie Run Detection
  // ============================================================================

  describe("Zombie Run Detection", () => {
    it.effect("finds zombie runs with expired locks", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "zombie-task",
            params: {},
            lockTimeout: 1,
          })
        );
        yield* Effect.promise(() => storage.acquireLock(run.id, 1));
        yield* Effect.promise(() =>
          storage.updateRun(run.id, { state: "running" })
        );

        yield* Effect.promise(() => sleep(1500));

        const zombies = yield* Effect.promise(() =>
          storage.getZombieRuns(["zombie-task"])
        );
        expect(zombies).toHaveLength(1);
        expect(zombies[0].id).toBe(run.id);
      })
    );

    it.effect("does not find runs with valid locks", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "valid-task",
            params: {},
            lockTimeout: 300,
          })
        );
        yield* Effect.promise(() => storage.acquireLock(run.id, 300));
        yield* Effect.promise(() =>
          storage.updateRun(run.id, { state: "running" })
        );

        const zombies = yield* Effect.promise(() =>
          storage.getZombieRuns(["valid-task"])
        );
        expect(zombies).toHaveLength(0);
      })
    );

    it.effect("only finds zombies in active states", () =>
      Effect.gen(function* () {
        const completedRun = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "completed-task",
            params: {},
            lockTimeout: 1,
          })
        );
        yield* Effect.promise(() =>
          storage.updateRun(completedRun.id, { state: "completed" })
        );

        const failedRun = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "failed-task",
            params: {},
            lockTimeout: 1,
          })
        );
        yield* Effect.promise(() =>
          storage.updateRun(failedRun.id, { state: "failed" })
        );

        yield* Effect.promise(() => sleep(1500));

        const zombies = yield* Effect.promise(() =>
          storage.getZombieRuns(["completed-task", "failed-task"])
        );
        expect(zombies).toHaveLength(0);
      })
    );
  });

  // ============================================================================
  // Active Run Detection
  // ============================================================================

  describe("Active Run Detection", () => {
    it.effect("detects active runs for overlap prevention", () =>
      Effect.gen(function* () {
        let hasActive = yield* Effect.promise(() =>
          storage.hasActiveRun("overlap-task")
        );
        expect(hasActive).toBe(false);

        yield* Effect.promise(() =>
          storage.createRun({
            taskId: "overlap-task",
            params: {},
            lockTimeout: 300,
          })
        );

        hasActive = yield* Effect.promise(() =>
          storage.hasActiveRun("overlap-task")
        );
        expect(hasActive).toBe(true);
      })
    );

    it.effect("considers paused runs as active", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "paused-task",
            params: {},
            lockTimeout: 300,
          })
        );
        yield* Effect.promise(() =>
          storage.updateRun(run.id, { state: "paused" })
        );

        const hasActive = yield* Effect.promise(() =>
          storage.hasActiveRun("paused-task")
        );
        expect(hasActive).toBe(true);
      })
    );

    it.effect("does not consider completed runs as active", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "done-task",
            params: {},
            lockTimeout: 300,
          })
        );
        yield* Effect.promise(() =>
          storage.updateRun(run.id, { state: "completed" })
        );

        const hasActive = yield* Effect.promise(() =>
          storage.hasActiveRun("done-task")
        );
        expect(hasActive).toBe(false);
      })
    );
  });

  // ============================================================================
  // Logging Tests
  // ============================================================================

  describe("Logging Operations", () => {
    it.effect("appends and retrieves logs", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "log-task",
            params: {},
            lockTimeout: 300,
          })
        );

        yield* Effect.promise(() =>
          storage.appendLog(run.id, "info", "Test message", { key: "value" })
        );
        yield* Effect.promise(() =>
          storage.appendLog(run.id, "error", "Error message")
        );

        const logs = yield* Effect.promise(() => storage.getLogs(run.id));
        expect(logs).toHaveLength(2);
        expect(logs[0].level).toBe("info");
        expect(logs[0].message).toBe("Test message");
        expect(logs[0].data).toEqual({ key: "value" });
        expect(logs[1].level).toBe("error");
      })
    );

    it.effect("respects log pagination", () =>
      Effect.gen(function* () {
        const run = yield* Effect.promise(() =>
          storage.createRun({
            taskId: "log-task",
            params: {},
            lockTimeout: 300,
          })
        );

        for (let i = 0; i < 5; i++) {
          yield* Effect.promise(() =>
            storage.appendLog(run.id, "info", `Message ${i}`)
          );
        }

        const firstPage = yield* Effect.promise(() =>
          storage.getLogs(run.id, { limit: 2, offset: 0 })
        );
        expect(firstPage).toHaveLength(2);

        const secondPage = yield* Effect.promise(() =>
          storage.getLogs(run.id, { limit: 2, offset: 2 })
        );
        expect(secondPage).toHaveLength(2);
      })
    );
  });

  // ============================================================================
  // End-to-End Executor Tests
  // ============================================================================

  describe("End-to-End Executor Tests", () => {
    it.effect("executes a simple task to completion", () =>
      Effect.gen(function* () {
        let executed = false;
        const task = createSimpleTask("e2e-simple", () => {
          executed = true;
        });

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(executed).toBe(true);
        expect(result.completed).toBe(true);
        expect(result.run.state).toBe("completed");
      })
    );

    it.effect("processes entire collection across multiple batches", () =>
      Effect.gen(function* () {
        const items = generateTestItems(10);
        const { task, processed } = createCollectionTask(
          "e2e-collection",
          items,
          {
            batchSize: 3,
          }
        );

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(true);
        expect(processed).toHaveLength(10);
        expect(result.itemsProcessed).toBe(10);
        expect(result.run.state).toBe("completed");
      })
    );

    it.effect("tracks progress with tickCount", () =>
      Effect.gen(function* () {
        const items = generateTestItems(5);
        const { task } = createCollectionTask("e2e-tick", items, {
          batchSize: 2,
        });

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(true);
        const finalRun = yield* Effect.promise(() => storage.getRun(run.id));
        expect(finalRun!.tickCount).toBe(5);
      })
    );

    it.effect("prevents overlapping runs when configured", () =>
      Effect.gen(function* () {
        const task = createNonOverlappingTask("e2e-overlap");

        const executor = createExecutor({ storage });
        yield* executor.startRunEffect(task);

        // Try to start second run - should fail with OverlapError
        const result = yield* Effect.either(executor.startRunEffect(task));

        expect(result._tag).toBe("Left");
        if (result._tag === "Left") {
          expect(result.left._tag).toBe("OverlapError");
          expect(result.left).toBeInstanceOf(OverlapError);
        }
      })
    );

    it.effect("persists logs during execution", () =>
      Effect.gen(function* () {
        const task = createSimpleTask("e2e-logs");

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        yield* Effect.promise(() => executor.execute(task, run));

        yield* Effect.promise(() => sleep(100));

        const logs = yield* Effect.promise(() => storage.getLogs(run.id));
        expect(logs.length).toBeGreaterThan(0);
      })
    );
  });

  // ============================================================================
  // Zombie Recovery Tests
  // ============================================================================

  describe("Zombie Recovery", () => {
    it.effect("recovers and resumes zombie runs on tick", () =>
      Effect.gen(function* () {
        const items = generateTestItems(10);
        const { task, processed } = createCollectionTask(
          "zombie-recovery",
          items,
          {
            batchSize: 2,
          }
        );

        const run = yield* Effect.promise(() =>
          storage.createRun({ taskId: task.id, params: {}, lockTimeout: 1 })
        );
        yield* Effect.promise(() => storage.acquireLock(run.id, 1));
        yield* Effect.promise(() =>
          storage.updateRun(run.id, {
            state: "running",
            cursor: "4",
            tickCount: 4,
            startedAt: new Date(),
          })
        );

        yield* Effect.promise(() => sleep(1500));

        const executor = createExecutor({ storage });
        const results = yield* Effect.promise(() =>
          executor.resumeZombies(new Map([[task.id, task]]))
        );

        expect(results).toHaveLength(1);
        expect(results[0].completed).toBe(true);
        expect(processed).toHaveLength(6);
      })
    );
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe("Error Handling", () => {
    it.effect("marks run as failed when process throws", () =>
      Effect.gen(function* () {
        const task = defineTask("failing-task")
          .description("A task that fails")
          .noCollection()
          .process(async () => {
            throw new Error("Intentional failure");
          })
          .build();

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(false);
        expect(result.run.state).toBe("failed");
        expect(result.run.errorMessage).toContain("Intentional failure");
      })
    );

    it.effect("marks run as failed when collection throws", () =>
      Effect.gen(function* () {
        const task = defineTask("collection-fail-task")
          .description("A task whose collection fails")
          .collection(async () => {
            throw new Error("Collection fetch failed");
          })
          .process(async () => {})
          .build();

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(false);
        expect(result.run.state).toBe("failed");
        expect(result.run.errorMessage).toContain("Collection fetch failed");
      })
    );
  });

  // ============================================================================
  // Cancel Tests
  // ============================================================================

  describe("Cancellation", () => {
    it.effect("can cancel a pending run", () =>
      Effect.gen(function* () {
        const task = createSimpleTask("cancel-pending");

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));

        const cancelled = yield* Effect.promise(() => executor.cancel(run.id));
        expect(cancelled.state).toBe("cancelled");
      })
    );

    it.effect("cannot cancel a completed run", () =>
      Effect.gen(function* () {
        const task = createSimpleTask("cancel-completed");

        const executor = createExecutor({ storage });
        const run = yield* executor.startRunEffect(task);
        yield* executor.executeEffect(task, run);

        // Try to cancel - should fail with InvalidStateError
        const result = yield* Effect.either(executor.cancelEffect(run.id));

        expect(result._tag).toBe("Left");
        if (result._tag === "Left") {
          expect(result.left._tag).toBe("InvalidStateError");
          expect(result.left).toBeInstanceOf(InvalidStateError);
        }
      })
    );
  });

  // ============================================================================
  // Batch Processing Tests
  // ============================================================================

  describe("Batch Processing", () => {
    it.effect("handles empty batches correctly", () =>
      Effect.gen(function* () {
        const items: Array<{ id: number; name: string }> = [];
        const { task, processed } = createCollectionTask("empty-batch", items, {
          batchSize: 5,
        });

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(true);
        expect(processed).toHaveLength(0);
        expect(result.itemsProcessed).toBe(0);
      })
    );

    it.effect("handles single item batch correctly", () =>
      Effect.gen(function* () {
        const items = generateTestItems(1);
        const { task, processed } = createCollectionTask(
          "single-batch",
          items,
          {
            batchSize: 5,
          }
        );

        const executor = createExecutor({ storage });
        const run = yield* Effect.promise(() => executor.startRun(task));
        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(true);
        expect(processed).toHaveLength(1);
        expect(result.itemsProcessed).toBe(1);
      })
    );

    it.effect("renews lock after each batch", () =>
      Effect.gen(function* () {
        const items = generateTestItems(6);
        const { task } = createCollectionTask("lock-renew", items, {
          batchSize: 2,
          processDelay: 10,
        });

        const executor = createExecutor({ storage, renewLockEveryBatch: true });
        const run = yield* Effect.promise(() => executor.startRun(task));

        // Record initial lock time
        const initialRun = yield* Effect.promise(() => storage.getRun(run.id));

        const result = yield* Effect.promise(() => executor.execute(task, run));

        expect(result.completed).toBe(true);

        // Lock should have been renewed (check updatedAt changed)
        const finalRun = yield* Effect.promise(() => storage.getRun(run.id));
        expect(finalRun!.updatedAt.getTime()).toBeGreaterThan(
          initialRun!.createdAt.getTime()
        );
      })
    );
  });
});
