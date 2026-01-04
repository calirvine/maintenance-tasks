import type { Run } from "@ts-maintenance-tasks/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { formatDate, formatDuration, getProgressDecimal } from "../../lib/format";
import Link from "next/link";
import { Button } from "../ui/button";
import { ArrowRight } from "lucide-react";

export interface RunListProps {
  runs: Run[];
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
 * RunList - displays a list of runs in a table
 */
export function RunList({ runs, basePath = "" }: RunListProps) {
  if (runs.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground">
        No runs yet
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID</TableHead>
          <TableHead>State</TableHead>
          <TableHead>Progress</TableHead>
          <TableHead>Started</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runs.map((run) => {
          const progress = run.tickTotal
            ? getProgressDecimal(run.tickCount, run.tickTotal)
            : null;
          const duration = run.startedAt
            ? (run.completedAt || new Date()).getTime() -
              new Date(run.startedAt).getTime()
            : null;

          return (
            <TableRow key={run.id}>
              <TableCell className="font-mono text-xs">
                {run.id.slice(0, 8)}...
              </TableCell>
              <TableCell>
                <Badge variant={getStateVariant(run.state)}>
                  {run.state}
                </Badge>
              </TableCell>
              <TableCell>
                {progress !== null ? (
                  <div className="space-y-1">
                    <Progress value={progress * 100} className="w-24" />
                    <div className="text-xs text-muted-foreground">
                      {run.tickCount} / {run.tickTotal}
                    </div>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-sm">
                {formatDate(run.startedAt)}
              </TableCell>
              <TableCell className="text-sm">
                {formatDuration(duration)}
              </TableCell>
              <TableCell className="text-right">
                <Link href={`${basePath}/runs/${run.id}`}>
                  <Button variant="ghost" size="sm">
                    View
                    <ArrowRight className="ml-2 h-3 w-3" />
                  </Button>
                </Link>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

