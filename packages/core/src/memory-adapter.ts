import type {
  StorageAdapter,
  Run,
  CreateRunInput,
  UpdateRunInput,
  ListRunsOptions,
  LogLevel,
  LogEntry,
  TaskState,
} from "./types";

// ============================================================================
// ID Generation
// ============================================================================

/**
 * Generate a simple unique ID (for in-memory use)
 */
function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

// ============================================================================
// In-Memory Storage Adapter
// ============================================================================

/**
 * In-memory storage adapter for testing and development
 * Not suitable for production use as data is not persisted
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private runs: Map<string, Run> = new Map();
  private logs: Map<string, LogEntry[]> = new Map();

  // ==========================================================================
  // Runs
  // ==========================================================================

  async createRun(input: CreateRunInput): Promise<Run> {
    const now = new Date();
    const run: Run = {
      id: generateId(),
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
    };

    this.runs.set(run.id, run);
    this.logs.set(run.id, []);
    return run;
  }

  async updateRun(runId: string, updates: UpdateRunInput): Promise<Run> {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Run "${runId}" not found`);
    }

    const updatedRun: Run = {
      ...run,
      ...updates,
      updatedAt: new Date(),
    };

    this.runs.set(runId, updatedRun);
    return updatedRun;
  }

  async getRun(runId: string): Promise<Run | null> {
    return this.runs.get(runId) ?? null;
  }

  async listRuns(taskId: string, options?: ListRunsOptions): Promise<Run[]> {
    const { limit = 50, offset = 0, state } = options ?? {};

    let runs = Array.from(this.runs.values())
      .filter((run) => run.taskId === taskId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Filter by state if specified
    if (state) {
      const states = Array.isArray(state) ? state : [state];
      runs = runs.filter((run) => states.includes(run.state));
    }

    return runs.slice(offset, offset + limit);
  }

  // ==========================================================================
  // Locks
  // ==========================================================================

  async acquireLock(runId: string, timeout: number): Promise<boolean> {
    const run = this.runs.get(runId);
    if (!run) {
      return false;
    }

    // Check if already locked and not expired
    if (run.lockedAt) {
      const lockExpiry = new Date(
        run.lockedAt.getTime() + run.lockTimeout * 1000
      );
      if (lockExpiry > new Date()) {
        // Still locked
        return false;
      }
    }

    // Acquire lock
    await this.updateRun(runId, {
      lockedAt: new Date(),
    });

    // Update lock timeout if different
    if (run.lockTimeout !== timeout) {
      const updatedRun = this.runs.get(runId)!;
      updatedRun.lockTimeout = timeout;
    }

    return true;
  }

  async renewLock(runId: string, timeout: number): Promise<boolean> {
    const run = this.runs.get(runId);
    if (!run || !run.lockedAt) {
      return false;
    }

    await this.updateRun(runId, {
      lockedAt: new Date(),
    });

    // Update lock timeout if different
    const updatedRun = this.runs.get(runId)!;
    updatedRun.lockTimeout = timeout;

    return true;
  }

  async releaseLock(runId: string): Promise<void> {
    const run = this.runs.get(runId);
    if (run) {
      await this.updateRun(runId, {
        lockedAt: null,
      });
    }
  }

  async getZombieRuns(taskIds: string[]): Promise<Run[]> {
    const now = new Date();
    const activeStates: TaskState[] = ["running", "pending"];

    return Array.from(this.runs.values()).filter((run) => {
      // Must be for one of the specified tasks
      if (!taskIds.includes(run.taskId)) {
        return false;
      }

      // Must be in an active state
      if (!activeStates.includes(run.state)) {
        return false;
      }

      // Must have an expired lock
      if (!run.lockedAt) {
        // No lock means it's a zombie if it's in running state
        return run.state === "running";
      }

      const lockExpiry = new Date(
        run.lockedAt.getTime() + run.lockTimeout * 1000
      );
      return lockExpiry < now;
    });
  }

  async hasActiveRun(taskId: string): Promise<boolean> {
    const activeStates: TaskState[] = ["pending", "running", "paused"];

    return Array.from(this.runs.values()).some(
      (run) => run.taskId === taskId && activeStates.includes(run.state)
    );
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
    const runLogs = this.logs.get(runId);
    if (!runLogs) {
      throw new Error(`Run "${runId}" not found`);
    }

    const entry: LogEntry = {
      id: generateId(),
      runId,
      level,
      message,
      data: data ?? null,
      createdAt: new Date(),
    };

    runLogs.push(entry);
  }

  async getLogs(
    runId: string,
    options?: { limit?: number; offset?: number }
  ): Promise<LogEntry[]> {
    const { limit = 100, offset = 0 } = options ?? {};
    const runLogs = this.logs.get(runId) ?? [];

    return runLogs
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(offset, offset + limit);
  }

  // ==========================================================================
  // Test Helpers
  // ==========================================================================

  /**
   * Clear all data (useful for tests)
   */
  clear(): void {
    this.runs.clear();
    this.logs.clear();
  }

  /**
   * Get all runs (useful for tests)
   */
  getAllRuns(): Run[] {
    return Array.from(this.runs.values());
  }

  /**
   * Get all logs for a run (useful for tests)
   */
  getAllLogs(runId: string): LogEntry[] {
    return this.logs.get(runId) ?? [];
  }
}
