import type { StorageAdapter, Run } from "@ts-maintenance-tasks/core";
import { getRun } from "../../lib/server";
import { getProgressDecimal } from "../../lib/format";

export interface RunDetailPrimitiveProps {
  storage: StorageAdapter;
  runId: string;
  children: (context: {
    run: Run | null;
    progress: number | null;
    duration: number | null;
    isTerminal: boolean;
    canPause: boolean;
    canResume: boolean;
    canCancel: boolean;
  }) => React.ReactNode;
}

/**
 * RunDetailPrimitive - headless component for building custom run detail pages
 * Provides data and computed values through render props pattern
 */
export async function RunDetailPrimitive({ 
  storage, 
  runId, 
  children 
}: RunDetailPrimitiveProps) {
  const run = await getRun(storage, runId);

  if (!run) {
    return (
      <>
        {children({
          run: null,
          progress: null,
          duration: null,
          isTerminal: true,
          canPause: false,
          canResume: false,
          canCancel: false,
        })}
      </>
    );
  }

  // Calculate progress
  const progress = run.tickTotal
    ? getProgressDecimal(run.tickCount, run.tickTotal)
    : null;

  // Calculate duration
  const duration = run.startedAt
    ? (run.completedAt || new Date()).getTime() -
      new Date(run.startedAt).getTime()
    : null;

  // Determine state flags
  const isTerminal = ["completed", "failed", "cancelled"].includes(run.state);
  const canPause = run.state === "running" && !isTerminal;
  const canResume =
    (run.state === "paused" || run.state === "interrupted") && !isTerminal;
  const canCancel = !isTerminal;

  return (
    <>
      {children({
        run,
        progress,
        duration,
        isTerminal,
        canPause,
        canResume,
        canCancel,
      })}
    </>
  );
}

