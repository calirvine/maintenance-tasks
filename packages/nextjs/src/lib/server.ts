/**
 * Server-side data fetching utilities for Next.js
 * Use these in Server Components to fetch maintenance task data directly from storage
 */

import type {
  TaskDefinition,
  Run,
  LogEntry,
  ListRunsOptions,
  StorageAdapter,
  TaskState,
} from "@ts-maintenance-tasks/core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface TaskWithStats
  extends Omit<AnyTaskDefinition, "collection" | "process" | "throttle"> {
  stats?: {
    total: number;
    active: number;
    completed: number;
    failed: number;
  };
}

/**
 * Calculate stats for a task from its runs
 */
async function calculateTaskStats(
  storage: StorageAdapter,
  taskId: string
): Promise<TaskWithStats["stats"]> {
  const runs = await storage.listRuns(taskId);

  const activeStates: TaskState[] = [
    "pending",
    "running",
    "paused",
    "interrupted",
  ];

  return {
    total: runs.length,
    active: runs.filter((r) => activeStates.includes(r.state)).length,
    completed: runs.filter((r) => r.state === "completed").length,
    failed: runs.filter((r) => r.state === "failed").length,
  };
}

/**
 * Get all registered tasks with stats
 *
 * @param storage - Storage adapter for fetching run data
 * @param tasks - Task definitions from taskRegistry.listAll()
 * @returns Tasks with aggregated statistics
 */
export async function getTasks(
  storage: StorageAdapter,
  tasks: AnyTaskDefinition[]
): Promise<TaskWithStats[]> {
  // Calculate stats for each task
  const tasksWithStats = await Promise.all(
    tasks.map(async (task) => {
      const stats = await calculateTaskStats(storage, task.id);

      // Omit functions from the task definition
      const { collection, process, throttle, ...taskData } = task;

      return {
        ...taskData,
        stats,
      } as TaskWithStats;
    })
  );

  return tasksWithStats;
}

/**
 * Get a single task by ID with stats
 */
export async function getTask(
  storage: StorageAdapter,
  tasks: AnyTaskDefinition[],
  taskId: string
): Promise<TaskWithStats | null> {
  const task = tasks.find((t) => t.id === taskId);

  if (!task) {
    return null;
  }

  const stats = await calculateTaskStats(storage, taskId);

  // Omit functions from the task definition
  const { collection, process, throttle, ...taskData } = task;

  return {
    ...taskData,
    stats,
  } as TaskWithStats;
}

/**
 * Get runs for a specific task
 */
export async function getTaskRuns(
  storage: StorageAdapter,
  taskId: string,
  options?: ListRunsOptions
): Promise<Run[]> {
  return await storage.listRuns(taskId, options);
}

/**
 * Get a single run by ID
 */
export async function getRun(
  storage: StorageAdapter,
  runId: string
): Promise<Run | null> {
  return await storage.getRun(runId);
}

/**
 * Get logs for a specific run
 */
export async function getLogs(
  storage: StorageAdapter,
  runId: string,
  options?: { limit?: number; offset?: number }
): Promise<LogEntry[]> {
  return await storage.getLogs(runId, options);
}

/**
 * Get dashboard stats for all tasks
 */
export async function getDashboardStats(
  storage: StorageAdapter,
  tasks: AnyTaskDefinition[]
): Promise<{
  totalTasks: number;
  activeRuns: number;
  completedRuns: number;
  failedRuns: number;
}> {
  const tasksWithStats = await getTasks(storage, tasks);

  const stats = {
    totalTasks: tasksWithStats.length,
    activeRuns: 0,
    completedRuns: 0,
    failedRuns: 0,
  };

  for (const task of tasksWithStats) {
    if (task.stats) {
      stats.activeRuns += task.stats.active;
      stats.completedRuns += task.stats.completed;
      stats.failedRuns += task.stats.failed;
    }
  }

  return stats;
}
