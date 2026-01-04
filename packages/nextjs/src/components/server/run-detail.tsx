import type {
  StorageAdapter,
  TaskDefinition,
  Run,
} from "@ts-maintenance-tasks/core";
import { getRun, getTask } from "../../lib/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { Separator } from "../ui/separator";
import { RunControls } from "../client/run-controls";
import { LogStream } from "../client/log-stream";
import { cn } from "../../lib/utils";
import {
  formatDate,
  formatDuration,
  getProgressDecimal,
} from "../../lib/format";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "../ui/button";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface RunDetailProps {
  storage: StorageAdapter;
  tasks: AnyTaskDefinition[];
  runId: string;
  className?: string;
  /**
   * Base path for links (e.g., "/maintenance" or "")
   * @default ""
   */
  basePath?: string;
}

/**
 * Get badge variant based on task state
 */
function getStateVariant(state: Run["state"]) {
  switch (state) {
    case "pending":
      return "pending" as const;
    case "running":
      return "running" as const;
    case "paused":
      return "paused" as const;
    case "interrupted":
      return "interrupted" as const;
    case "completed":
      return "completed" as const;
    case "failed":
      return "failed" as const;
    case "cancelled":
      return "cancelled" as const;
    default:
      return "secondary" as const;
  }
}

/**
 * RunDetail component - displays run status, progress, and logs
 * Server Component that fetches data directly from storage
 */
export async function RunDetail({
  storage,
  tasks: taskDefinitions,
  runId,
  className,
  basePath = "",
}: RunDetailProps) {
  const run = await getRun(storage, runId);

  if (!run) {
    return (
      <div className={cn("w-full max-w-7xl mx-auto p-8", className)}>
        <Card>
          <CardContent className="flex items-center justify-center h-48">
            <div className="text-center">
              <p className="text-lg font-medium text-muted-foreground">
                Run not found
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                The run "{runId}" does not exist
              </p>
              <Link href={basePath || "/"} className="mt-4 inline-block">
                <Button variant="outline">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Dashboard
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const task = await getTask(storage, taskDefinitions, run.taskId);
  const progress: number | null = run.tickTotal
    ? getProgressDecimal(run.tickCount, run.tickTotal)
    : null;
  const duration: number | null = run.startedAt
    ? (run.completedAt || new Date()).getTime() -
      new Date(run.startedAt).getTime()
    : null;

  return (
    <div className={cn("w-full max-w-7xl mx-auto p-8 space-y-8", className)}>
      {/* Header */}
      <div>
        <Link
          href={`${basePath}/tasks/${run.taskId}`}
          className="inline-block mb-4"
        >
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Task
          </Button>
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">
              {task?.description || run.taskId}
            </h1>
            <p className="text-muted-foreground mt-2 font-mono">{run.id}</p>
          </div>
          <Badge
            variant={getStateVariant(run.state)}
            className="text-base px-4 py-2"
          >
            {run.state}
          </Badge>
        </div>
      </div>
      <>
        {/* Run Status */}
        <Card>
          <CardHeader>
            <CardTitle>Status & Progress</CardTitle>
            <CardDescription>Current execution state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Progress Bar */}
            {progress !== null && run.tickTotal !== null ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">
                    {run.tickCount} / {run.tickTotal} (
                    {Math.round(progress * 100)}%)
                  </span>
                </div>
                <Progress value={progress * 100} />
              </div>
            ) : null}

            <Separator />

            {/* Timing Info */}
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <div className="text-sm text-muted-foreground">Created</div>
                <div className="text-lg font-medium">
                  {formatDate(run.createdAt)}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Started</div>
                <div className="text-lg font-medium">
                  {formatDate(run.startedAt)}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Duration</div>
                <div className="text-lg font-medium">
                  {formatDuration(duration)}
                </div>
              </div>
            </div>

            {/* Error Display */}
            {run.state === "failed" && run.errorMessage && (
              <>
                <Separator />
                <div className="space-y-2">
                  <div className="text-sm font-medium text-destructive">
                    Error Message
                  </div>
                  <div className="bg-destructive/10 text-destructive p-4 rounded-md text-sm font-mono">
                    {run.errorMessage}
                  </div>
                  {run.errorStack && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                        Stack Trace
                      </summary>
                      <pre className="mt-2 bg-muted p-4 rounded-md overflow-x-auto">
                        {run.errorStack}
                      </pre>
                    </details>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Run Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Controls</CardTitle>
            <CardDescription>Manage this run's execution</CardDescription>
          </CardHeader>
          <CardContent>
            <RunControls runId={run.id} initialState={run.state} />
          </CardContent>
        </Card>

        {/* Parameters */}
        {run.params &&
          typeof run.params === "object" &&
          Object.keys(run.params as object).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Parameters</CardTitle>
                <CardDescription>Configuration for this run</CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="bg-muted p-4 rounded-md overflow-x-auto text-sm">
                  {JSON.stringify(run.params, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
      </>

      {/* Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Logs</CardTitle>
          <CardDescription>Real-time execution logs</CardDescription>
        </CardHeader>
        <CardContent>
          <LogStream runId={run.id} initialState={run.state} />
        </CardContent>
      </Card>
    </div>
  );
}
