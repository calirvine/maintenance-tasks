import type {
  HttpRequest,
  HttpResponse,
  StorageAdapter,
  MaintenanceTasksConfig,
} from "../types";
import { TaskRegistry } from "../registry";
import { TaskExecutor } from "../executor";

// ============================================================================
// Types
// ============================================================================

export interface HandlerContext {
  registry: TaskRegistry;
  executor: TaskExecutor;
  storage: StorageAdapter;
}

interface RouteMatch {
  handler: (
    ctx: HandlerContext,
    params: Record<string, string>,
    body: unknown
  ) => Promise<HttpResponse>;
  params: Record<string, string>;
}

// ============================================================================
// Response Helpers
// ============================================================================

function json(status: number, body: unknown): HttpResponse {
  return {
    status,
    body,
    headers: { "Content-Type": "application/json" },
  };
}

function ok(body: unknown): HttpResponse {
  return json(200, body);
}

function created(body: unknown): HttpResponse {
  return json(201, body);
}

function notFound(message: string): HttpResponse {
  return json(404, { error: message });
}

function badRequest(message: string): HttpResponse {
  return json(400, { error: message });
}

function conflict(message: string): HttpResponse {
  return json(409, { error: message });
}

function serverError(message: string): HttpResponse {
  return json(500, { error: message });
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * GET /tasks - List all registered tasks
 */
async function listTasks(ctx: HandlerContext): Promise<HttpResponse> {
  const summaries = ctx.registry.listSummaries();
  return ok({ tasks: summaries });
}

/**
 * GET /tasks/:taskId - Get task info + recent runs
 */
async function getTask(
  ctx: HandlerContext,
  params: Record<string, string>
): Promise<HttpResponse> {
  const taskId = params["taskId"]!;

  const task = ctx.registry.get(taskId);
  if (!task) {
    return notFound(`Task "${taskId}" not found`);
  }

  const runs = await ctx.storage.listRuns(taskId, { limit: 10 });

  return ok({
    task: {
      id: task.id,
      description: task.description,
      preventOverlap: task.preventOverlap,
      hasFileInput: !!task.fileInput,
      hasCollection: task.collection !== null,
      batchSize: task.batchSize,
      lockTimeout: task.lockTimeout,
    },
    runs,
  });
}

/**
 * POST /tasks/:taskId/runs - Start a new run
 */
async function startRun(
  ctx: HandlerContext,
  params: Record<string, string>,
  body: unknown
): Promise<HttpResponse> {
  const taskId = params["taskId"]!;

  const task = ctx.registry.get(taskId);
  if (!task) {
    return notFound(`Task "${taskId}" not found`);
  }

  try {
    const runParams = (body as { params?: unknown })?.params ?? {};
    const run = await ctx.executor.startRun(task, { params: runParams });

    // Execute the run (non-blocking in real scenarios, but for simplicity we run inline)
    // In production, this would be queued or run in background
    const result = await ctx.executor.execute(task, run);

    return created({
      run: result.run,
      completed: result.completed,
      itemsProcessed: result.itemsProcessed,
      error: result.error?.message,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("already has an active run")) {
      return conflict(message);
    }

    if (message.includes("Invalid params")) {
      return badRequest(message);
    }

    return serverError(message);
  }
}

/**
 * GET /runs/:runId - Get run status
 */
async function getRun(
  ctx: HandlerContext,
  params: Record<string, string>
): Promise<HttpResponse> {
  const runId = params["runId"]!;

  const run = await ctx.storage.getRun(runId);
  if (!run) {
    return notFound(`Run "${runId}" not found`);
  }

  const logs = await ctx.storage.getLogs(runId, { limit: 50 });

  return ok({ run, logs });
}

/**
 * POST /runs/:runId/pause - Pause a running task
 */
async function pauseRun(
  ctx: HandlerContext,
  params: Record<string, string>
): Promise<HttpResponse> {
  const runId = params["runId"]!;

  try {
    const run = await ctx.executor.pause(runId);
    return ok({ run });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("not found")) {
      return notFound(message);
    }

    if (message.includes("Cannot pause")) {
      return badRequest(message);
    }

    return serverError(message);
  }
}

/**
 * POST /runs/:runId/resume - Resume a paused task
 */
async function resumeRun(
  ctx: HandlerContext,
  params: Record<string, string>
): Promise<HttpResponse> {
  const runId = params["runId"]!;

  const run = await ctx.storage.getRun(runId);
  if (!run) {
    return notFound(`Run "${runId}" not found`);
  }

  const task = ctx.registry.get(run.taskId);
  if (!task) {
    return notFound(`Task "${run.taskId}" not found`);
  }

  try {
    const result = await ctx.executor.resume(task, runId);
    return ok({
      run: result.run,
      completed: result.completed,
      itemsProcessed: result.itemsProcessed,
      error: result.error?.message,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("Cannot resume")) {
      return badRequest(message);
    }

    return serverError(message);
  }
}

/**
 * POST /runs/:runId/cancel - Cancel a task
 */
async function cancelRun(
  ctx: HandlerContext,
  params: Record<string, string>
): Promise<HttpResponse> {
  const runId = params["runId"]!;

  try {
    const run = await ctx.executor.cancel(runId);
    return ok({ run });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes("not found")) {
      return notFound(message);
    }

    if (message.includes("Cannot cancel")) {
      return badRequest(message);
    }

    return serverError(message);
  }
}

/**
 * POST /cron/tick - Resume zombie runs
 */
async function cronTick(ctx: HandlerContext): Promise<HttpResponse> {
  const tasks = new Map(ctx.registry.listAll().map((task) => [task.id, task]));

  const results = await ctx.executor.resumeZombies(tasks);

  return ok({
    resumed: results.length,
    results: results.map((r) => ({
      runId: r.run.id,
      taskId: r.run.taskId,
      completed: r.completed,
      itemsProcessed: r.itemsProcessed,
      error: r.error?.message,
    })),
  });
}

// ============================================================================
// Router
// ============================================================================

interface Route {
  method: string;
  pattern: RegExp;
  paramNames: string[];
  handler: (
    ctx: HandlerContext,
    params: Record<string, string>,
    body: unknown
  ) => Promise<HttpResponse>;
}

function createRoute(
  method: string,
  path: string,
  handler: (
    ctx: HandlerContext,
    params: Record<string, string>,
    body: unknown
  ) => Promise<HttpResponse>
): Route {
  // Convert path pattern to regex, extracting param names
  const paramNames: string[] = [];
  const patternStr = path.replace(/:(\w+)/g, (_, name) => {
    paramNames.push(name);
    return "([^/]+)";
  });

  return {
    method,
    pattern: new RegExp(`^${patternStr}$`),
    paramNames,
    handler,
  };
}

const routes: Route[] = [
  createRoute("GET", "/tasks", listTasks),
  createRoute("GET", "/tasks/:taskId", getTask),
  createRoute("POST", "/tasks/:taskId/runs", startRun),
  createRoute("GET", "/runs/:runId", getRun),
  createRoute("POST", "/runs/:runId/pause", pauseRun),
  createRoute("POST", "/runs/:runId/resume", resumeRun),
  createRoute("POST", "/runs/:runId/cancel", cancelRun),
  createRoute("POST", "/cron/tick", cronTick),
];

function matchRoute(method: string, path: string): RouteMatch | null {
  for (const route of routes) {
    if (route.method !== method) continue;

    const match = path.match(route.pattern);
    if (match) {
      const params: Record<string, string> = {};
      route.paramNames.forEach((name, i) => {
        params[name] = match[i + 1]!;
      });
      return { handler: route.handler, params };
    }
  }

  return null;
}

// ============================================================================
// Main Handler Factory
// ============================================================================

export interface CreateHandlerOptions extends MaintenanceTasksConfig {
  registry?: TaskRegistry;
}

/**
 * Create the main HTTP handler for maintenance tasks
 *
 * @example
 * ```typescript
 * const handler = createHandler({
 *   storage: new MemoryStorageAdapter(),
 *   registry: taskRegistry,
 * });
 *
 * // In your framework's route handler:
 * const response = await handler({
 *   method: 'GET',
 *   path: '/tasks',
 *   params: {},
 *   body: null,
 * });
 * ```
 */
export function createHandler(options: CreateHandlerOptions) {
  const { storage, registry = new TaskRegistry(), basePath = "" } = options;

  const executor = new TaskExecutor({
    storage,
    defaultLockTimeout: options.lockTimeout,
  });

  const ctx: HandlerContext = {
    registry,
    executor,
    storage,
  };

  return async (request: HttpRequest): Promise<HttpResponse> => {
    // Strip base path if present
    let path = request.path;
    if (basePath && path.startsWith(basePath)) {
      path = path.slice(basePath.length) || "/";
    }

    // Normalize path
    if (!path.startsWith("/")) {
      path = "/" + path;
    }

    const match = matchRoute(request.method, path);
    if (!match) {
      return notFound(`No route found for ${request.method} ${path}`);
    }

    try {
      return await match.handler(ctx, match.params, request.body);
    } catch (error) {
      console.error("Handler error:", error);
      const message = error instanceof Error ? error.message : String(error);
      return serverError(message);
    }
  };
}

// Re-export for convenience
export type { HttpRequest, HttpResponse };
