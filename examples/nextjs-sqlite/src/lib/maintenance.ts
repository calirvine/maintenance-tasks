/**
 * Maintenance Tasks Configuration
 *
 * Single source of truth for all maintenance task setup.
 */

import { createMaintenanceTasks } from "@ts-maintenance-tasks/nextjs";
import { createDrizzleSQLiteAdapter } from "@ts-maintenance-tasks/adapter-drizzle-sqlite";
import { db } from "@/db";
import { allTasks } from "@/tasks";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const maintenance = createMaintenanceTasks({
  adapter: createDrizzleSQLiteAdapter({ db: db as any }),
  tasks: allTasks,
  basePath: "",  // Using root path for this example
  apiPath: "/api/maintenance",
});
