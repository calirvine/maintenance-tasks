"use client";

import { useEffect, useState } from "react";
import type { Run } from "@ts-maintenance-tasks/core";

/**
 * Hook for polling a run's status
 * Automatically stops polling when run reaches a terminal state
 */
export function useRunPolling(runId: string, interval = 2000) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let timeoutId: NodeJS.Timeout;

    const fetchRun = async () => {
      try {
        const res = await fetch(`/api/maintenance/runs/${runId}`, {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error(`Failed to fetch run: ${res.statusText}`);
        }

        const data = (await res.json()) as { run: Run };
        
        if (mounted) {
          setRun(data.run);
          setError(null);
          setIsLoading(false);

          // Stop polling if terminal state
          const terminalStates = ["completed", "failed", "cancelled"];
          if (!terminalStates.includes(data.run.state)) {
            timeoutId = setTimeout(fetchRun, interval);
          }
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err : new Error("Unknown error"));
          setIsLoading(false);
        }
      }
    };

    fetchRun();

    return () => {
      mounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [runId, interval]);

  return { run, error, isLoading };
}

/**
 * Hook for polling logs
 */
export function useLogsPolling(runId: string, interval = 2000) {
  const [logs, setLogs] = useState<any[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let timeoutId: NodeJS.Timeout;

    const fetchLogs = async () => {
      try {
        const res = await fetch(`/api/maintenance/runs/${runId}/logs`, {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error(`Failed to fetch logs: ${res.statusText}`);
        }

        const data = (await res.json()) as { logs?: any[] };
        
        if (mounted) {
          setLogs(data.logs || []);
          setError(null);
          setIsLoading(false);

          // Continue polling
          timeoutId = setTimeout(fetchLogs, interval);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err : new Error("Unknown error"));
          setIsLoading(false);
        }
      }
    };

    fetchLogs();

    return () => {
      mounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [runId, interval]);

  return { logs, error, isLoading };
}

