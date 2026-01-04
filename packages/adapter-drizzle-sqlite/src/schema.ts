import {
  sqliteTable,
  text,
  integer,
  index,
} from "drizzle-orm/sqlite-core";

/**
 * Maintenance task runs table
 * Stores the state and progress of each task execution
 * 
 * Note: SQLite stores timestamps as integers (Unix epoch) or text (ISO8601)
 * We use integer mode for better performance
 */
export const maintenanceRuns = sqliteTable(
  "maintenance_runs",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    state: text("state").notNull(), // pending, running, paused, interrupted, completed, failed, cancelled
    params: text("params", { mode: "json" }),
    cursor: text("cursor"),

    // Progress tracking
    tickCount: integer("tick_count").default(0).notNull(),
    tickTotal: integer("tick_total"),

    // Locking for distributed execution (stored as Unix timestamp in milliseconds)
    lockedAt: integer("locked_at", { mode: "timestamp_ms" }),
    lockTimeout: integer("lock_timeout").notNull(), // seconds

    // Error information
    errorMessage: text("error_message"),
    errorStack: text("error_stack"),

    // Timestamps (stored as Unix timestamp in milliseconds)
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("maintenance_runs_task_id_idx").on(table.taskId),
    index("maintenance_runs_state_idx").on(table.state),
    index("maintenance_runs_task_state_idx").on(table.taskId, table.state),
  ]
);

/**
 * Maintenance task logs table
 * Stores log entries for each run
 */
export const maintenanceLogs = sqliteTable(
  "maintenance_logs",
  {
    id: text("id").primaryKey(),
    runId: text("run_id").notNull().references(() => maintenanceRuns.id, { onDelete: "cascade" }),
    level: text("level").notNull(), // debug, info, warn, error
    message: text("message").notNull(),
    data: text("data", { mode: "json" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("maintenance_logs_run_id_idx").on(table.runId),
    index("maintenance_logs_run_id_created_at_idx").on(table.runId, table.createdAt),
  ]
);

/**
 * Type for inserting a new run
 */
export type NewMaintenanceRun = typeof maintenanceRuns.$inferInsert;

/**
 * Type for selecting a run
 */
export type MaintenanceRun = typeof maintenanceRuns.$inferSelect;

/**
 * Type for inserting a new log entry
 */
export type NewMaintenanceLog = typeof maintenanceLogs.$inferInsert;

/**
 * Type for selecting a log entry
 */
export type MaintenanceLog = typeof maintenanceLogs.$inferSelect;
