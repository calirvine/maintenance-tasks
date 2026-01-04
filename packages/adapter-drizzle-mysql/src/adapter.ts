import { eq, and, inArray, sql, desc, asc } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type {
  StorageAdapter,
  Run,
  CreateRunInput,
  UpdateRunInput,
  ListRunsOptions,
  LogLevel,
  LogEntry,
  TaskState,
} from "@ts-maintenance-tasks/core";
import { maintenanceRuns, maintenanceLogs } from "./schema";

// ============================================================================
// ID Generation
// ============================================================================

/**
 * Generate a unique ID using timestamp + random
 */
function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// Drizzle MySQL Storage Adapter
// ============================================================================

export interface DrizzleMySqlAdapterConfig {
  /**
   * Drizzle database instance (from drizzle-orm/mysql2)
   */
  db: MySql2Database<Record<string, unknown>>;
}

/**
 * Drizzle ORM storage adapter for MySQL
 */
export class DrizzleMySqlStorageAdapter implements StorageAdapter {
  private db: MySql2Database<Record<string, unknown>>;

  constructor(config: DrizzleMySqlAdapterConfig) {
    this.db = config.db;
  }

  // ==========================================================================
  // Helper to convert DB row to Run type
  // ==========================================================================

  private toRun(row: typeof maintenanceRuns.$inferSelect): Run {
    return {
      id: row.id,
      taskId: row.taskId,
      state: row.state as TaskState,
      params: row.params,
      cursor: row.cursor,
      tickCount: row.tickCount,
      tickTotal: row.tickTotal,
      lockedAt: row.lockedAt,
      lockTimeout: row.lockTimeout,
      errorMessage: row.errorMessage,
      errorStack: row.errorStack,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toLogEntry(row: typeof maintenanceLogs.$inferSelect): LogEntry {
    return {
      id: row.id,
      runId: row.runId,
      level: row.level as LogLevel,
      message: row.message,
      data: row.data as Record<string, unknown> | null,
      createdAt: row.createdAt,
    };
  }

  // ==========================================================================
  // Runs
  // ==========================================================================

  async createRun(input: CreateRunInput): Promise<Run> {
    const now = new Date();
    const id = generateId();

    await this.db.insert(maintenanceRuns).values({
      id,
      taskId: input.taskId,
      state: "pending",
      params: input.params,
      cursor: null,
      tickCount: 0,
      tickTotal: null,
      lockedAt: null,
      lockTimeout: input.lockTimeout,
      errorMessage: null,
      errorStack: null,
      startedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const [row] = await this.db
      .select()
      .from(maintenanceRuns)
      .where(eq(maintenanceRuns.id, id))
      .limit(1);

    return this.toRun(row!);
  }

  async updateRun(runId: string, updates: UpdateRunInput): Promise<Run> {
    const updateData: Partial<typeof maintenanceRuns.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (updates.state !== undefined) updateData.state = updates.state;
    if (updates.cursor !== undefined) updateData.cursor = updates.cursor;
    if (updates.tickCount !== undefined)
      updateData.tickCount = updates.tickCount;
    if (updates.tickTotal !== undefined)
      updateData.tickTotal = updates.tickTotal;
    if (updates.lockedAt !== undefined) updateData.lockedAt = updates.lockedAt;
    if (updates.errorMessage !== undefined)
      updateData.errorMessage = updates.errorMessage;
    if (updates.errorStack !== undefined)
      updateData.errorStack = updates.errorStack;
    if (updates.startedAt !== undefined)
      updateData.startedAt = updates.startedAt;
    if (updates.completedAt !== undefined)
      updateData.completedAt = updates.completedAt;

    await this.db
      .update(maintenanceRuns)
      .set(updateData)
      .where(eq(maintenanceRuns.id, runId));

    const [row] = await this.db
      .select()
      .from(maintenanceRuns)
      .where(eq(maintenanceRuns.id, runId))
      .limit(1);

    if (!row) {
      throw new Error(`Run "${runId}" not found`);
    }

    return this.toRun(row);
  }

  async getRun(runId: string): Promise<Run | null> {
    const [row] = await this.db
      .select()
      .from(maintenanceRuns)
      .where(eq(maintenanceRuns.id, runId))
      .limit(1);

    return row ? this.toRun(row) : null;
  }

  async listRuns(taskId: string, options?: ListRunsOptions): Promise<Run[]> {
    const { limit = 50, offset = 0, state } = options ?? {};

    const query = this.db
      .select()
      .from(maintenanceRuns)
      .where(eq(maintenanceRuns.taskId, taskId))
      .orderBy(desc(maintenanceRuns.createdAt))
      .limit(limit)
      .offset(offset);

    const rows = await query;

    let runs = rows.map((row) => this.toRun(row));

    if (state) {
      const states = Array.isArray(state) ? state : [state];
      runs = runs.filter((run) => states.includes(run.state));
    }

    return runs;
  }

  // ==========================================================================
  // Locks
  // ==========================================================================

  async acquireLock(runId: string, timeout: number): Promise<boolean> {
    const now = new Date();

    // Try to acquire lock only if not currently locked or lock has expired
    // MySQL uses DATE_ADD for interval arithmetic
    const result = await this.db
      .update(maintenanceRuns)
      .set({
        lockedAt: now,
        lockTimeout: timeout,
        updatedAt: now,
      })
      .where(
        and(
          eq(maintenanceRuns.id, runId),
          sql`(
            ${maintenanceRuns.lockedAt} IS NULL 
            OR DATE_ADD(${maintenanceRuns.lockedAt}, INTERVAL ${maintenanceRuns.lockTimeout} SECOND) < NOW()
          )`
        )
      );

    // Check if any rows were affected
    return (result as unknown as { affectedRows: number }).affectedRows > 0;
  }

  async renewLock(runId: string, timeout: number): Promise<boolean> {
    const now = new Date();

    const result = await this.db
      .update(maintenanceRuns)
      .set({
        lockedAt: now,
        lockTimeout: timeout,
        updatedAt: now,
      })
      .where(
        and(
          eq(maintenanceRuns.id, runId),
          sql`${maintenanceRuns.lockedAt} IS NOT NULL`
        )
      );

    return (result as unknown as { affectedRows: number }).affectedRows > 0;
  }

  async releaseLock(runId: string): Promise<void> {
    await this.db
      .update(maintenanceRuns)
      .set({
        lockedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(maintenanceRuns.id, runId));
  }

  async getZombieRuns(taskIds: string[]): Promise<Run[]> {
    if (taskIds.length === 0) {
      return [];
    }

    const activeStates: TaskState[] = ["running", "pending"];

    // Find runs that are in active state with expired locks
    const rows = await this.db
      .select()
      .from(maintenanceRuns)
      .where(
        and(
          inArray(maintenanceRuns.taskId, taskIds),
          inArray(maintenanceRuns.state, activeStates),
          sql`(
            ${maintenanceRuns.lockedAt} IS NULL 
            OR DATE_ADD(${maintenanceRuns.lockedAt}, INTERVAL ${maintenanceRuns.lockTimeout} SECOND) < NOW()
          )`
        )
      );

    return rows.map((row) => this.toRun(row));
  }

  async hasActiveRun(taskId: string): Promise<boolean> {
    const activeStates: TaskState[] = ["pending", "running", "paused"];

    const [row] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(maintenanceRuns)
      .where(
        and(
          eq(maintenanceRuns.taskId, taskId),
          inArray(maintenanceRuns.state, activeStates)
        )
      );

    return (row?.count ?? 0) > 0;
  }

  // ==========================================================================
  // Logs
  // ==========================================================================

  async appendLog(
    runId: string,
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>
  ): Promise<void> {
    await this.db.insert(maintenanceLogs).values({
      id: generateId(),
      runId,
      level,
      message,
      data: data ?? null,
      createdAt: new Date(),
    });
  }

  async getLogs(
    runId: string,
    options?: { limit?: number; offset?: number }
  ): Promise<LogEntry[]> {
    const { limit = 100, offset = 0 } = options ?? {};

    const rows = await this.db
      .select()
      .from(maintenanceLogs)
      .where(eq(maintenanceLogs.runId, runId))
      .orderBy(asc(maintenanceLogs.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((row) => this.toLogEntry(row));
  }
}

/**
 * Create a new Drizzle MySQL storage adapter
 */
export function createDrizzleMySqlAdapter(
  config: DrizzleMySqlAdapterConfig
): DrizzleMySqlStorageAdapter {
  return new DrizzleMySqlStorageAdapter(config);
}
