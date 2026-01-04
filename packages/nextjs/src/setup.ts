/**
 * Unified setup for Next.js maintenance tasks
 */

import { NextRequest, NextResponse } from "next/server";
import {
  TaskRegistry,
  TaskExecutor,
  createHandler,
  type StorageAdapter,
  type TaskDefinition,
  type Run,
} from "@ts-maintenance-tasks/core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface MaintenanceTasksConfig {
  /**
   * Storage adapter for persisting runs and logs
   */
  adapter: StorageAdapter;

  /**
   * Task definitions to register
   */
  tasks: AnyTaskDefinition[];

  /**
   * Base path for the UI pages
   * @default "/maintenance"
   */
  basePath?: string;

  /**
   * Base path for the API routes
   * @default "/api/maintenance"
   */
  apiPath?: string;

  /**
   * Default lock timeout in seconds
   * @default 300
   */
  lockTimeout?: number;
}

export interface StartRunResult {
  run: Run;
  completed: boolean;
  itemsProcessed: number;
  error?: string;
}

export interface MaintenanceTasks {
  /**
   * Next.js API route handler
   * Use as: export const GET = maintenance.handler; export const POST = maintenance.handler;
   */
  handler: (
    request: NextRequest,
    context: { params: Promise<{ path?: string[] }> }
  ) => Promise<NextResponse>;

  /**
   * Storage adapter
   */
  storage: StorageAdapter;

  /**
   * Task registry with all registered tasks
   */
  registry: TaskRegistry;

  /**
   * Task executor for programmatic control
   */
  executor: TaskExecutor;

  /**
   * All registered task definitions
   */
  tasks: AnyTaskDefinition[];

  /**
   * Base path for UI pages
   */
  basePath: string;

  /**
   * Base path for API routes
   */
  apiPath: string;

  /**
   * Start a new run for a task (direct, no HTTP)
   */
  startRun: (taskId: string, params?: unknown) => Promise<StartRunResult>;

  /**
   * Pause a running task (direct, no HTTP)
   */
  pauseRun: (runId: string) => Promise<Run>;

  /**
   * Resume a paused task (direct, no HTTP)
   */
  resumeRun: (runId: string) => Promise<StartRunResult>;

  /**
   * Cancel a task run (direct, no HTTP)
   */
  cancelRun: (runId: string) => Promise<Run>;
}

/**
 * Create a complete maintenance tasks setup for Next.js
 *
 * @example
 * ```typescript
 * // lib/maintenance.ts
 * import { createMaintenanceTasks } from "@ts-maintenance-tasks/nextjs";
 * import { createDrizzleSQLiteAdapter } from "@ts-maintenance-tasks/adapter-drizzle-sqlite";
 * import { db } from "@/db";
 * import { myTask1, myTask2 } from "@/tasks";
 *
 * export const maintenance = createMaintenanceTasks({
 *   adapter: createDrizzleSQLiteAdapter({ db }),
 *   tasks: [myTask1, myTask2],
 * });
 *
 * // app/api/maintenance/[...path]/route.ts
 * import { maintenance } from "@/lib/maintenance";
 * export const GET = maintenance.handler;
 * export const POST = maintenance.handler;
 *
 * // app/maintenance/[[...path]]/page.tsx
 * import { createMaintenancePages } from "@ts-maintenance-tasks/nextjs";
 * import { maintenance } from "@/lib/maintenance";
 * export default createMaintenancePages(maintenance);
 * ```
 */
export function createMaintenanceTasks(
  config: MaintenanceTasksConfig
): MaintenanceTasks {
  const {
    adapter: storage,
    tasks,
    basePath = "/maintenance",
    apiPath = "/api/maintenance",
    lockTimeout,
  } = config;

  // Create registry and register all tasks
  const registry = new TaskRegistry();
  for (const task of tasks) {
    registry.register(task);
  }

  // Create executor
  const executor = new TaskExecutor({
    storage,
    defaultLockTimeout: lockTimeout,
  });

  // Create core HTTP handler
  const coreHandler = createHandler({
    storage,
    registry,
    basePath: apiPath,
    lockTimeout,
  });

  // Create Next.js handler wrapper
  const handler = async (
    request: NextRequest,
    _context: { params: Promise<{ path?: string[] }> }
  ): Promise<NextResponse> => {
    try {
      const url = new URL(request.url);
      let path = url.pathname;

      if (apiPath && path.startsWith(apiPath)) {
        path = path.slice(apiPath.length) || "/";
      }

      let body: unknown = null;
      if (["POST", "PUT", "PATCH"].includes(request.method)) {
        try {
          body = await request.json();
        } catch {
          // No body or invalid JSON
        }
      }

      const response = await coreHandler({
        method: request.method,
        path,
        params: {},
        body,
      });

      return NextResponse.json(response.body, {
        status: response.status,
        headers: response.headers,
      });
    } catch (error) {
      console.error("Maintenance tasks handler error:", error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Internal server error" },
        { status: 500 }
      );
    }
  };

  // Direct execution methods
  const startRun = async (taskId: string, params?: unknown): Promise<StartRunResult> => {
    const task = registry.get(taskId);
    if (!task) {
      throw new Error(`Task "${taskId}" not found`);
    }

    const run = await executor.startRun(task, { params: params ?? {} });
    const result = await executor.execute(task, run);

    return {
      run: result.run,
      completed: result.completed,
      itemsProcessed: result.itemsProcessed,
      error: result.error?.message,
    };
  };

  const pauseRun = async (runId: string): Promise<Run> => {
    return await executor.pause(runId);
  };

  const resumeRun = async (runId: string): Promise<StartRunResult> => {
    const run = await storage.getRun(runId);
    if (!run) {
      throw new Error(`Run "${runId}" not found`);
    }

    const task = registry.get(run.taskId);
    if (!task) {
      throw new Error(`Task "${run.taskId}" not found`);
    }

    const result = await executor.resume(task, runId);

    return {
      run: result.run,
      completed: result.completed,
      itemsProcessed: result.itemsProcessed,
      error: result.error?.message,
    };
  };

  const cancelRun = async (runId: string): Promise<Run> => {
    return await executor.cancel(runId);
  };

  return {
    handler,
    storage,
    registry,
    executor,
    tasks,
    basePath,
    apiPath,
    startRun,
    pauseRun,
    resumeRun,
    cancelRun,
  };
}
