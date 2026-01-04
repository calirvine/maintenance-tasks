"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import { useToast } from "../../hooks/use-toast";
import {
  pauseRunAction,
  resumeRunAction,
  cancelRunAction,
} from "../../lib/actions";
import { Pause, Play, XCircle, Loader2 } from "lucide-react";
import type { TaskState } from "@ts-maintenance-tasks/core";

export interface RunControlsProps {
  runId: string;
  initialState: TaskState;
  className?: string;
}

/**
 * RunControls - client component for controlling run execution
 * Uses server actions for mutations
 */
export function RunControls({
  runId,
  initialState,
  className,
}: RunControlsProps) {
  const [state, setState] = useState(initialState);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handlePause = async () => {
    setIsLoading(true);
    try {
      await pauseRunAction(runId);
      setState("paused");
      toast({
        title: "Run paused",
        description: "The task execution has been paused",
      });
    } catch (error) {
      toast({
        title: "Failed to pause run",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResume = async () => {
    setIsLoading(true);
    try {
      await resumeRunAction(runId);
      setState("running");
      toast({
        title: "Run resumed",
        description: "The task execution has been resumed",
      });
    } catch (error) {
      toast({
        title: "Failed to resume run",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this run? This cannot be undone.")) {
      return;
    }

    setIsLoading(true);
    try {
      await cancelRunAction(runId);
      setState("cancelled");
      toast({
        title: "Run cancelled",
        description: "The task execution has been cancelled",
      });
    } catch (error) {
      toast({
        title: "Failed to cancel run",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isTerminalState = ["completed", "failed", "cancelled"].includes(state);
  const canPause = state === "running" && !isTerminalState;
  const canResume = (state === "paused" || state === "interrupted") && !isTerminalState;
  const canCancel = !isTerminalState;

  return (
    <div className={className}>
      <div className="flex gap-2">
        <Button
          onClick={handlePause}
          disabled={!canPause || isLoading}
          variant="outline"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Pause className="mr-2 h-4 w-4" />
          )}
          Pause
        </Button>

        <Button
          onClick={handleResume}
          disabled={!canResume || isLoading}
          variant="outline"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          Resume
        </Button>

        <Button
          onClick={handleCancel}
          disabled={!canCancel || isLoading}
          variant="destructive"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="mr-2 h-4 w-4" />
          )}
          Cancel
        </Button>
      </div>

      {isTerminalState && (
        <p className="text-sm text-muted-foreground mt-4">
          This run has finished and cannot be controlled
        </p>
      )}
    </div>
  );
}
