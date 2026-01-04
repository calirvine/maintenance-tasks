import type { StorageAdapter, TaskDefinition, Run } from "@ts-maintenance-tasks/core";
import { getTask, getTaskRuns } from "../../lib/server";
import type { TaskWithStats } from "../../lib/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface TaskDetailPrimitiveProps {
  storage: StorageAdapter;
  tasks: AnyTaskDefinition[];
  taskId: string;
  limit?: number;
  children: (context: {
    task: TaskWithStats | null;
    runs: Run[];
    stats: {
      total: number;
      active: number;
      completed: number;
      failed: number;
    };
  }) => React.ReactNode;
}

/**
 * TaskDetailPrimitive - headless component for building custom task detail pages
 * Provides data through render props pattern
 */
export async function TaskDetailPrimitive({
  storage,
  tasks: taskDefinitions,
  taskId,
  limit = 20,
  children,
}: TaskDetailPrimitiveProps) {
  const [task, runs] = await Promise.all([
    getTask(storage, taskDefinitions, taskId),
    getTaskRuns(storage, taskId, { limit }),
  ]);

  // Calculate run stats
  const stats = {
    total: runs.length,
    active: runs.filter((r) =>
      ["pending", "running", "paused", "interrupted"].includes(r.state)
    ).length,
    completed: runs.filter((r) => r.state === "completed").length,
    failed: runs.filter((r) => r.state === "failed").length,
  };

  return <>{children({ task, runs, stats })}</>;
}

