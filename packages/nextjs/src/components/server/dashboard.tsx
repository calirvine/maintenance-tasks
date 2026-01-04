import type { StorageAdapter, TaskDefinition } from "@ts-maintenance-tasks/core";
import { getTasks, getDashboardStats } from "../../lib/server";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { TaskCard } from "./task-card";
import { cn } from "../../lib/utils";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface DashboardProps {
  storage: StorageAdapter;
  tasks: AnyTaskDefinition[];
  className?: string;
  /**
   * Base path for links (e.g., "/maintenance" or "")
   * Task links will be `${basePath}/tasks/${taskId}`
   * @default ""
   */
  basePath?: string;
}

/**
 * Dashboard component - displays all registered maintenance tasks
 * Server Component that fetches data directly from storage
 */
export async function Dashboard({ storage, tasks: taskDefinitions, className, basePath = "" }: DashboardProps) {
  const [tasks, stats] = await Promise.all([
    getTasks(storage, taskDefinitions),
    getDashboardStats(storage, taskDefinitions),
  ]);

  return (
    <div className={cn("w-full max-w-7xl mx-auto p-8 space-y-8", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">
            Maintenance Tasks
          </h1>
          <p className="text-muted-foreground mt-2">
            Manage and monitor your maintenance tasks
          </p>
        </div>
        <Badge variant="outline" className="text-base px-4 py-2">
          {stats.totalTasks} {stats.totalTasks === 1 ? "task" : "tasks"}
        </Badge>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Runs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeRuns}</div>
            <p className="text-xs text-muted-foreground">Currently running</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Completed Runs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.completedRuns}</div>
            <p className="text-xs text-muted-foreground">Successfully finished</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Runs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.failedRuns}</div>
            <p className="text-xs text-muted-foreground">Encountered errors</p>
          </CardContent>
        </Card>
      </div>

      {/* Task List */}
      {tasks.length === 0 ? (
        <Card>
          <CardContent className="flex items-center justify-center h-48">
            <div className="text-center">
              <p className="text-lg font-medium text-muted-foreground">
                No tasks registered
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Register tasks using the TaskRegistry
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} basePath={basePath} />
          ))}
        </div>
      )}
    </div>
  );
}

