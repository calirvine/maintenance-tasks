/**
 * Additional types for the Next.js package
 */

import type { TaskState } from "@ts-maintenance-tasks/core";

/**
 * State badge variant mapping
 */
export type StateBadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "pending"
  | "running"
  | "paused"
  | "interrupted"
  | "completed"
  | "failed"
  | "cancelled";

/**
 * Helper to get badge variant from task state
 */
export function getStateBadgeVariant(state: TaskState): StateBadgeVariant {
  switch (state) {
    case "pending":
      return "pending";
    case "running":
      return "running";
    case "paused":
      return "paused";
    case "interrupted":
      return "interrupted";
    case "completed":
      return "completed";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
    default:
      return "secondary";
  }
}

