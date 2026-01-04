/**
 * Catchall page builder for Next.js maintenance tasks
 */

import { notFound } from "next/navigation";
import type { MaintenanceTasks } from "./setup";
import { Dashboard } from "./components/server/dashboard";
import { TaskDetail } from "./components/server/task-detail";
import { RunDetail } from "./components/server/run-detail";

interface PageProps {
  params: Promise<{ path?: string[] }>;
}

/**
 * Create a catchall page component for maintenance tasks
 *
 * This handles routing for:
 * - `/maintenance` → Dashboard
 * - `/maintenance/tasks/[taskId]` → Task Detail
 * - `/maintenance/runs/[runId]` → Run Detail
 *
 * @example
 * ```typescript
 * // app/maintenance/[[...path]]/page.tsx
 * import { createMaintenancePages } from "@ts-maintenance-tasks/nextjs";
 * import { maintenance } from "@/lib/maintenance";
 *
 * export default createMaintenancePages(maintenance);
 * ```
 *
 * You can override individual pages by creating them manually:
 * ```typescript
 * // app/maintenance/page.tsx - Custom dashboard
 * import { Dashboard } from "@ts-maintenance-tasks/nextjs";
 * import { maintenance } from "@/lib/maintenance";
 *
 * export const metadata = { title: "My Custom Title" };
 *
 * export default function Page() {
 *   return <Dashboard {...maintenance} />;
 * }
 * ```
 */
export function createMaintenancePages(maintenance: MaintenanceTasks) {
  return async function MaintenancePage({ params }: PageProps) {
    const { path = [] } = await params;
    const { storage, tasks, basePath } = maintenance;

    // Dashboard: /maintenance or /maintenance/
    if (path.length === 0) {
      return <Dashboard storage={storage} tasks={tasks} basePath={basePath} />;
    }

    // Task detail: /maintenance/tasks/[taskId]
    if (path[0] === "tasks" && path.length === 2) {
      const taskId = path[1]!;
      const task = tasks.find((t) => t.id === taskId);
      if (!task) {
        notFound();
      }
      return (
        <TaskDetail
          storage={storage}
          tasks={tasks}
          taskId={taskId}
          basePath={basePath}
        />
      );
    }

    // Run detail: /maintenance/runs/[runId]
    if (path[0] === "runs" && path.length === 2) {
      const runId = path[1]!;
      const run = await storage.getRun(runId);
      if (!run) {
        notFound();
      }
      return (
        <RunDetail
          storage={storage}
          tasks={tasks}
          runId={runId}
          basePath={basePath}
        />
      );
    }

    // Unknown route
    notFound();
  };
}
