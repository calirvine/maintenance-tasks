import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import type { TaskWithStats } from "../../lib/server";
import { ArrowRight, CheckCircle2, XCircle, Clock } from "lucide-react";

export interface TaskCardProps {
  task: TaskWithStats;
  /**
   * Base path for links (e.g., "/maintenance" or "")
   * @default ""
   */
  basePath?: string;
}

/**
 * TaskCard - displays a single task in the dashboard
 */
export function TaskCard({ task, basePath = "" }: TaskCardProps) {
  const stats = task.stats || { total: 0, active: 0, completed: 0, failed: 0 };

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg">{task.description}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">{task.id}</p>
          </div>
          {task.preventOverlap && (
            <Badge variant="outline" className="ml-2">
              No Overlap
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="space-y-1">
            <div className="flex items-center justify-center text-running">
              <Clock className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold">{stats.active}</div>
            <div className="text-xs text-muted-foreground">Active</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center text-completed">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold">{stats.completed}</div>
            <div className="text-xs text-muted-foreground">Done</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center text-failed">
              <XCircle className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold">{stats.failed}</div>
            <div className="text-xs text-muted-foreground">Failed</div>
          </div>
        </div>

        {/* Configuration */}
        <div className="space-y-1 pt-2 border-t">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Batch Size:</span>
            <span className="font-medium">{task.batchSize}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Lock Timeout:</span>
            <span className="font-medium">{task.lockTimeout}s</span>
          </div>
        </div>

        {/* Actions */}
        <Link href={`${basePath}/tasks/${task.id}`} className="block">
          <Button className="w-full" variant="outline">
            View Details
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

