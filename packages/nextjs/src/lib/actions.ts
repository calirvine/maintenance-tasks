"use server";

/**
 * Server Actions for maintenance tasks
 * These handle mutations (start, pause, resume, cancel runs) by calling the HTTP API
 * 
 * Note: Server actions use the HTTP API instead of direct storage access because:
 * 1. The executor and task logic live in the HTTP handler
 * 2. Direct storage access would bypass the executor's state management
 * 3. Tasks need to be triggered through the proper execution pipeline
 */

import { revalidatePath } from "next/cache";

/**
 * Get the base URL for API requests
 * Server actions need to call the HTTP API to trigger task execution
 */
function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

/**
 * Start a new task run
 */
export async function startRunAction(taskId: string, params: unknown) {
  const baseUrl = getBaseUrl();
  
  const res = await fetch(`${baseUrl}/api/maintenance/tasks/${taskId}/runs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ params: params || {} }),
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
    throw new Error(error.error || "Failed to start run");
  }

  const data = await res.json();

  // Revalidate relevant pages
  revalidatePath(`/maintenance/tasks/${taskId}`);
  revalidatePath("/maintenance");

  return data;
}

/**
 * Pause a running task
 */
export async function pauseRunAction(runId: string) {
  const baseUrl = getBaseUrl();
  
  const res = await fetch(`${baseUrl}/api/maintenance/runs/${runId}/pause`, {
    method: "POST",
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
    throw new Error(error.error || "Failed to pause run");
  }

  const data = await res.json();

  // Revalidate relevant pages
  revalidatePath(`/maintenance/runs/${runId}`);

  return data;
}

/**
 * Resume a paused task
 */
export async function resumeRunAction(runId: string) {
  const baseUrl = getBaseUrl();
  
  const res = await fetch(`${baseUrl}/api/maintenance/runs/${runId}/resume`, {
    method: "POST",
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
    throw new Error(error.error || "Failed to resume run");
  }

  const data = await res.json();

  // Revalidate relevant pages
  revalidatePath(`/maintenance/runs/${runId}`);

  return data;
}

/**
 * Cancel a task run
 */
export async function cancelRunAction(runId: string) {
  const baseUrl = getBaseUrl();
  
  const res = await fetch(`${baseUrl}/api/maintenance/runs/${runId}/cancel`, {
    method: "POST",
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
    throw new Error(error.error || "Failed to cancel run");
  }

  const data = await res.json();

  // Revalidate relevant pages
  revalidatePath(`/maintenance/runs/${runId}`);

  return data;
}

