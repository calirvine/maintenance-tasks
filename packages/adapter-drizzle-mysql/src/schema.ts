import {
  mysqlTable,
  text,
  timestamp,
  json,
  int,
  varchar,
  index,
} from "drizzle-orm/mysql-core";

/**
 * Maintenance task runs table
 * Stores the state and progress of each task execution
 */
export const maintenanceRuns = mysqlTable(
  "maintenance_runs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    taskId: varchar("task_id", { length: 255 }).notNull(),
    state: varchar("state", { length: 20 }).notNull(), // pending, running, paused, interrupted, completed, failed, cancelled
    params: json("params"),
    cursor: text("cursor"),

    // Progress tracking
    tickCount: int("tick_count").default(0).notNull(),
    tickTotal: int("tick_total"),

    // Locking for distributed execution
    lockedAt: timestamp("locked_at"),
    lockTimeout: int("lock_timeout").notNull(), // seconds

    // Error information
    errorMessage: text("error_message"),
    errorStack: text("error_stack"),

    // Timestamps
    startedAt: timestamp("started_at"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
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
export const maintenanceLogs = mysqlTable(
  "maintenance_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    runId: varchar("run_id", { length: 36 }).notNull(),
    level: varchar("level", { length: 10 }).notNull(), // debug, info, warn, error
    message: text("message").notNull(),
    data: json("data"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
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
