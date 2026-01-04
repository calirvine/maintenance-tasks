import type { StorageAdapter, TaskDefinition } from "@ts-maintenance-tasks/core";
import { getTask, getTaskRuns } from "../../lib/server";
import { schemaToFormFields } from "../../lib/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { Separator } from "../ui/separator";
import { RunList } from "./run-list";
import { StartRunForm } from "../client/start-run-form";
import { cn } from "../../lib/utils";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "../ui/button";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

export interface TaskDetailProps {
  storage: StorageAdapter;
  tasks: AnyTaskDefinition[];
  taskId: string;
  className?: string;
  hideForm?: boolean;
  /**
   * Base path for links (e.g., "/maintenance" or "")
   * @default ""
   */
  basePath?: string;
}

/**
 * TaskDetail component - displays task info and recent runs
 * Server Component that fetches data directly from storage
 */
export async function TaskDetail({ 
  storage, 
  tasks: taskDefinitions, 
  taskId, 
  className, 
  hideForm = false,
  basePath = "",
}: TaskDetailProps) {
  const [task, runs] = await Promise.all([
    getTask(storage, taskDefinitions, taskId),
    getTaskRuns(storage, taskId, { limit: 20 }),
  ]);

  if (!task) {
    return (
      <div className={cn("w-full max-w-7xl mx-auto p-8", className)}>
        <Card>
          <CardContent className="flex items-center justify-center h-48">
            <div className="text-center">
              <p className="text-lg font-medium text-muted-foreground">
                Task not found
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                The task "{taskId}" does not exist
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

  return (
    <div className={cn("w-full max-w-7xl mx-auto p-8 space-y-8", className)}>
      {/* Header */}
      <div>
        <Link href={basePath || "/"} className="inline-block mb-4">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">
              {task.description}
            </h1>
            <p className="text-muted-foreground mt-2">{task.id}</p>
          </div>
          {task.preventOverlap && (
            <Badge variant="secondary" className="text-base px-4 py-2">
              No Overlap
            </Badge>
          )}
        </div>
      </div>

      {/* Task Info */}
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>Task settings and parameters</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="text-sm text-muted-foreground">Batch Size</div>
              <div className="text-2xl font-bold">{task.batchSize}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Lock Timeout</div>
              <div className="text-2xl font-bold">{task.lockTimeout}s</div>
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Prevent Overlap:</span>
              <Badge variant={task.preventOverlap ? "default" : "secondary"}>
                {task.preventOverlap ? "Yes" : "No"}
              </Badge>
            </div>
            {task.paramsSchema && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Has Parameters:</span>
                <Badge variant="default">Yes</Badge>
              </div>
            )}
            {task.fileInput && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">File Input:</span>
                <Badge variant="default">{task.fileInput.accept}</Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Start Run Form */}
      {!hideForm && (
        <Card>
          <CardHeader>
            <CardTitle>Start New Run</CardTitle>
            <CardDescription>
              Configure and start a new execution of this task
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StartRunForm 
              taskId={task.id} 
              formFields={task.paramsSchema ? schemaToFormFields(task.paramsSchema) ?? undefined : undefined}
              basePath={basePath} 
            />
          </CardContent>
        </Card>
      )}

      {/* Recent Runs */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Runs</CardTitle>
          <CardDescription>
            History of task executions (showing last 20)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RunList runs={runs} basePath={basePath} />
        </CardContent>
      </Card>
    </div>
  );
}

