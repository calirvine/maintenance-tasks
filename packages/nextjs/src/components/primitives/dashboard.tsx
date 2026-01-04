import type { StorageAdapter, TaskDefinition } from "@ts-maintenance-tasks/core";
import { getTasks } from "../../lib/server";
import type { TaskWithStats } from "../../lib/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface DashboardPrimitiveProps {
  storage: StorageAdapter;
  tasks: AnyTaskDefinition[];
  children: (context: {
    tasks: TaskWithStats[];
    stats: {
      total: number;
      active: number;
      completed: number;
      failed: number;
    };
  }) => React.ReactNode;
}

/**
 * DashboardPrimitive - headless component for building custom dashboards
 * Provides data through render props pattern
 */
export async function DashboardPrimitive({ 
  storage, 
  tasks: taskDefinitions, 
  children 
}: DashboardPrimitiveProps) {
  const tasks = await getTasks(storage, taskDefinitions);
  
  // Calculate stats
  const stats = {
    total: tasks.length,
    active: 0,
    completed: 0,
    failed: 0,
  };

  for (const task of tasks) {
    if (task.stats) {
      stats.active += task.stats.active;
      stats.completed += task.stats.completed;
      stats.failed += task.stats.failed;
    }
  }

  return <>{children({ tasks, stats })}</>;
}

