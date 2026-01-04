import {
  pgTable,
  text,
  timestamp,
  jsonb,
  integer,
  index,
} from "drizzle-orm/pg-core";

/**
 * Maintenance task runs table
 * Stores the state and progress of each task execution
 */
export const maintenanceRuns = pgTable(
  "maintenance_runs",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    state: text("state").notNull(), // pending, running, paused, interrupted, completed, failed, cancelled
    params: jsonb("params"),
    cursor: text("cursor"),

    // Progress tracking
    tickCount: integer("tick_count").default(0).notNull(),
    tickTotal: integer("tick_total"),

    // Locking for distributed execution
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockTimeout: integer("lock_timeout").notNull(), // seconds

    // Error information
    errorMessage: text("error_message"),
    errorStack: text("error_stack"),

    // Timestamps
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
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
export const maintenanceLogs = pgTable(
  "maintenance_logs",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => maintenanceRuns.id, { onDelete: "cascade" }),
    level: text("level").notNull(), // debug, info, warn, error
    message: text("message").notNull(),
    data: jsonb("data"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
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
