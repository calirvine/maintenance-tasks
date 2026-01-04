import { describe, test, expect, beforeEach } from "bun:test";
import {
  defineTask,
  TaskRegistry,
  MemoryStorageAdapter,
  createExecutor,
  createHandler,
} from "./index";

describe("defineTask", () => {
  test("creates a task with description", () => {
    const task = defineTask("test-task")
      .description("A test task")
      .noCollection()
      .process(async () => {})
      .build();

    expect(task.id).toBe("test-task");
    expect(task.description).toBe("A test task");
    expect(task.collection).toBeNull();
  });

  test("creates a task with collection", async () => {
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const processed: number[] = [];

    const task = defineTask("collection-task")
      .description("A task with collection")
      .collection(async ({ cursor }) => {
        const startIndex = cursor ? parseInt(cursor) : 0;
        const batch = items.slice(startIndex, startIndex + 2);
        return {
          items: batch,
          nextCursor:
            startIndex + 2 < items.length ? String(startIndex + 2) : null,
        };
      })
      .process(async ({ item }) => {
        processed.push(item.id);
      })
      .build();

    expect(task.id).toBe("collection-task");
    expect(task.collection).not.toBeNull();
  });

  test("throws if no description", () => {
    expect(() =>
      defineTask("no-desc")
        .noCollection()
        .process(async () => {})
        .build()
    ).toThrow('Task "no-desc" must have a description');
  });

  test("throws if no process function", () => {
    expect(() =>
      defineTask("no-process")
        .description("Missing process")
        .noCollection()
        .build()
    ).toThrow('Task "no-process" must have a process function');
  });
});

describe("TaskRegistry", () => {
  let registry: TaskRegistry;

  beforeEach(() => {
    registry = new TaskRegistry();
  });

  test("registers and retrieves tasks", () => {
    const task = defineTask("my-task")
      .description("Test")
      .noCollection()
      .process(async () => {})
      .build();

    registry.register(task);

    expect(registry.has("my-task")).toBe(true);
    expect(registry.get("my-task")).toBe(task);
  });

  test("throws on duplicate registration", () => {
    const task = defineTask("dup-task")
      .description("Test")
      .noCollection()
      .process(async () => {})
      .build();

    registry.register(task);

    expect(() => registry.register(task)).toThrow(
      'Task "dup-task" is already registered'
    );
  });

  test("lists all tasks", () => {
    const task1 = defineTask("task-1")
      .description("First")
      .noCollection()
      .process(async () => {})
      .build();
    const task2 = defineTask("task-2")
      .description("Second")
      .noCollection()
      .process(async () => {})
      .build();

    registry.registerAll([task1, task2]);

    expect(registry.listIds()).toEqual(["task-1", "task-2"]);
  });
});

describe("MemoryStorageAdapter", () => {
  let storage: MemoryStorageAdapter;

  beforeEach(() => {
    storage = new MemoryStorageAdapter();
  });

  test("creates and retrieves runs", async () => {
    const run = await storage.createRun({
      taskId: "test-task",
      params: { foo: "bar" },
      lockTimeout: 300,
    });

    expect(run.taskId).toBe("test-task");
    expect(run.state).toBe("pending");
    expect(run.params).toEqual({ foo: "bar" });

    const retrieved = await storage.getRun(run.id);
    expect(retrieved).toEqual(run);
  });

  test("updates runs", async () => {
    const run = await storage.createRun({
      taskId: "test-task",
      params: {},
      lockTimeout: 300,
    });

    const updated = await storage.updateRun(run.id, {
      state: "running",
      cursor: "abc",
    });

    expect(updated.state).toBe("running");
    expect(updated.cursor).toBe("abc");
  });

  test("acquires and releases locks", async () => {
    const run = await storage.createRun({
      taskId: "test-task",
      params: {},
      lockTimeout: 300,
    });

    const acquired = await storage.acquireLock(run.id, 300);
    expect(acquired).toBe(true);

    // Can't acquire again while locked
    const second = await storage.acquireLock(run.id, 300);
    expect(second).toBe(false);

    await storage.releaseLock(run.id);

    // Can acquire after release
    const third = await storage.acquireLock(run.id, 300);
    expect(third).toBe(true);
  });
});

describe("TaskExecutor", () => {
  let storage: MemoryStorageAdapter;
  let registry: TaskRegistry;

  beforeEach(() => {
    storage = new MemoryStorageAdapter();
    registry = new TaskRegistry();
  });

  test("executes a no-collection task", async () => {
    let executed = false;

    const task = defineTask("simple-task")
      .description("A simple task")
      .noCollection()
      .process(async ({ logger }) => {
        logger.info("Running task");
        executed = true;
      })
      .build();

    registry.register(task);
    const executor = createExecutor({ storage });

    const run = await executor.startRun(task);
    const result = await executor.execute(task, run);

    expect(executed).toBe(true);
    expect(result.completed).toBe(true);
    expect(result.run.state).toBe("completed");
  });

  test("executes a collection task", async () => {
    const items = [
      { id: "a", name: "Alice" },
      { id: "b", name: "Bob" },
      { id: "c", name: "Charlie" },
    ];
    const processed: string[] = [];

    const task = defineTask("batch-task")
      .description("Process items in batches")
      .batchSize(2)
      .collection(async ({ cursor }) => {
        const startIndex = cursor ? parseInt(cursor) : 0;
        const batch = items.slice(startIndex, startIndex + 2);
        return {
          items: batch,
          nextCursor:
            startIndex + 2 < items.length ? String(startIndex + 2) : null,
        };
      })
      .process(async ({ item }) => {
        processed.push(item.name);
      })
      .build();

    registry.register(task);
    const executor = createExecutor({ storage });

    const run = await executor.startRun(task);
    const result = await executor.execute(task, run);

    expect(result.completed).toBe(true);
    expect(processed).toEqual(["Alice", "Bob", "Charlie"]);
    expect(result.itemsProcessed).toBe(3);
  });

  test("prevents overlapping runs when configured", async () => {
    const task = defineTask("no-overlap")
      .description("No overlapping runs")
      .preventOverlap()
      .noCollection()
      .process(async () => {
        // Long running task
        await new Promise((r) => setTimeout(r, 100));
      })
      .build();

    registry.register(task);
    const executor = createExecutor({ storage });

    // Start first run
    await executor.startRun(task);

    // Try to start second run - should fail
    await expect(executor.startRun(task)).rejects.toThrow(
      "already has an active run"
    );
  });
});

describe("HTTP Handler", () => {
  let storage: MemoryStorageAdapter;
  let registry: TaskRegistry;
  let handler: ReturnType<typeof createHandler>;

  beforeEach(() => {
    storage = new MemoryStorageAdapter();
    registry = new TaskRegistry();

    const task = defineTask("http-test")
      .description("Test task for HTTP handler")
      .noCollection()
      .process(async () => {})
      .build();

    registry.register(task);

    handler = createHandler({ storage, registry });
  });

  test("GET /tasks returns list of tasks", async () => {
    const response = await handler({
      method: "GET",
      path: "/tasks",
      params: {},
      body: null,
    });

    expect(response.status).toBe(200);
    expect((response.body as { tasks: unknown[] }).tasks).toHaveLength(1);
  });

  test("GET /tasks/:taskId returns task info", async () => {
    const response = await handler({
      method: "GET",
      path: "/tasks/http-test",
      params: {},
      body: null,
    });

    expect(response.status).toBe(200);
    expect((response.body as { task: { id: string } }).task.id).toBe(
      "http-test"
    );
  });

  test("POST /tasks/:taskId/runs starts a new run", async () => {
    const response = await handler({
      method: "POST",
      path: "/tasks/http-test/runs",
      params: {},
      body: { params: {} },
    });

    expect(response.status).toBe(201);
    expect((response.body as { completed: boolean }).completed).toBe(true);
  });

  test("GET /tasks/:taskId returns 404 for unknown task", async () => {
    const response = await handler({
      method: "GET",
      path: "/tasks/unknown",
      params: {},
      body: null,
    });

    expect(response.status).toBe(404);
  });
});
