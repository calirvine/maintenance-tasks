"use client";

import { useEffect, useRef } from "react";
import { useLogsPolling } from "../../hooks/use-run-polling";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import { formatDate } from "../../lib/format";
import { cn } from "../../lib/utils";
import type { LogLevel, TaskState } from "@ts-maintenance-tasks/core";

export interface LogStreamProps {
  runId: string;
  initialState?: TaskState;
  refreshInterval?: number;
  className?: string;
}

/**
 * Get color class for log level
 */
function getLogLevelColor(level: LogLevel): string {
  switch (level) {
    case "debug":
      return "text-muted-foreground";
    case "info":
      return "text-foreground";
    case "warn":
      return "text-yellow-600 dark:text-yellow-500";
    case "error":
      return "text-red-600 dark:text-red-500";
    default:
      return "text-foreground";
  }
}

/**
 * Get badge variant for log level
 */
function getLogLevelVariant(level: LogLevel): "default" | "destructive" | "outline" | "secondary" {
  switch (level) {
    case "debug":
      return "secondary";
    case "info":
      return "outline";
    case "warn":
      return "default";
    case "error":
      return "destructive";
    default:
      return "outline";
  }
}

/**
 * LogStream - client component for displaying real-time logs
 * Uses polling to fetch new logs
 */
export function LogStream({
  runId,
  initialState,
  refreshInterval = 2000,
  className,
}: LogStreamProps) {
  const { logs, isLoading, error } = useLogsPolling(runId, refreshInterval);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  if (isLoading && logs.length === 0) {
    return (
      <div className={cn("space-y-2", className)}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("text-destructive p-4 border border-destructive rounded-md", className)}>
        <p className="font-medium">Failed to load logs</p>
        <p className="text-sm mt-1">{error.message}</p>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-32 text-muted-foreground border rounded-md",
          className
        )}
      >
        No logs yet
      </div>
    );
  }

  return (
    <div className={className}>
      <div
        ref={scrollRef}
        className="max-h-[600px] overflow-y-auto border rounded-md bg-muted/30"
      >
        <div className="p-4 space-y-2 font-mono text-sm">
          {logs.map((log: any) => (
            <div
              key={log.id}
              className="flex items-start gap-3 p-2 rounded hover:bg-muted/50"
            >
              <Badge variant={getLogLevelVariant(log.level)} className="shrink-0 mt-0.5">
                {log.level.toUpperCase()}
              </Badge>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <span>{formatDate(log.createdAt)}</span>
                </div>
                <div className={cn("break-words", getLogLevelColor(log.level))}>
                  {log.message}
                </div>
                {log.data && Object.keys(log.data).length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                      Additional Data
                    </summary>
                    <pre className="mt-1 text-xs bg-background p-2 rounded overflow-x-auto">
                      {JSON.stringify(log.data, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {initialState && !["completed", "failed", "cancelled"].includes(initialState) && (
        <p className="text-xs text-muted-foreground mt-2">
          Live updates • Refreshing every {refreshInterval / 1000}s
        </p>
      )}
    </div>
  );
}

