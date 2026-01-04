import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { Effect } from "effect";
import type { RunNotFoundError, StorageError } from "./errors";

// ============================================================================
// Task States
// ============================================================================

export type TaskState =
  | "pending" // Created but not started
  | "running" // Currently executing
  | "paused" // Manually paused, can resume
  | "interrupted" // System interrupted (timeout), will auto-resume via cron
  | "completed" // Finished successfully
  | "failed" // Terminated with error
  | "cancelled"; // Manually cancelled

// ============================================================================
// Logger
// ============================================================================

export interface TaskLogger {
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
  debug(message: string, data?: Record<string, unknown>): void;
}

// ============================================================================
// Collection Types
// ============================================================================

export interface CollectionResult<TItem, TCursor = string> {
  items: TItem[];
  nextCursor: TCursor | null;
}

export interface CollectionContext<TParams, TCursor = string> {
  params: TParams;
  cursor: TCursor | null;
  logger: TaskLogger;
  signal: AbortSignal;
}

export type CollectionFn<TParams, TItem, TCursor = string> = (
  context: CollectionContext<TParams, TCursor>
) => Promise<CollectionResult<TItem, TCursor>>;

// ============================================================================
// Process Types
// ============================================================================

export interface ProcessContext<TParams> {
  params: TParams;
  logger: TaskLogger;
  signal: AbortSignal;
}

export interface ProcessItemContext<TParams, TItem>
  extends ProcessContext<TParams> {
  item: TItem;
}

export type ProcessFn<TParams> = (
  context: ProcessContext<TParams>
) => Promise<void>;

export type ProcessItemFn<TParams, TItem> = (
  context: ProcessItemContext<TParams, TItem>
) => Promise<void>;

// ============================================================================
// Throttle Types
// ============================================================================

export interface ThrottleConfig {
  condition: () => Promise<boolean>;
  backoff: number; // milliseconds
}

// ============================================================================
// Task Definition
// ============================================================================

export interface TaskDefinition<
  TParams = unknown,
  TItem = unknown,
  TCursor = string
> {
  id: string;
  description: string;

  // Schema for params validation (Standard Schema)
  paramsSchema?: StandardSchemaV1<TParams>;

  // Configuration
  batchSize: number;
  lockTimeout: number; // seconds
  preventOverlap: boolean;
  throttle?: ThrottleConfig;

  // File input stub
  fileInput?: {
    accept: string;
  };

  // Collection function (null for no-collection tasks)
  collection: CollectionFn<TParams, TItem, TCursor> | null;

  // Process function
  process: TItem extends never
    ? ProcessFn<TParams>
    : ProcessItemFn<TParams, TItem>;
}

// ============================================================================
// Run Types
// ============================================================================

export interface Run {
  id: string;
  taskId: string;
  state: TaskState;
  params: unknown;
  cursor: string | null;

  // Progress
  tickCount: number;
  tickTotal: number | null;

  // Locking
  lockedAt: Date | null;
  lockTimeout: number; // seconds

  // Error info
  errorMessage: string | null;
  errorStack: string | null;

  // Timestamps
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRunInput {
  taskId: string;
  params: unknown;
  lockTimeout: number;
}

export interface UpdateRunInput {
  state?: TaskState;
  cursor?: string | null;
  tickCount?: number;
  tickTotal?: number | null;
  lockedAt?: Date | null;
  errorMessage?: string | null;
  errorStack?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
}

// ============================================================================
// Log Types
// ============================================================================

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  id: string;
  runId: string;
  level: LogLevel;
  message: string;
  data: Record<string, unknown> | null;
  createdAt: Date;
}

// ============================================================================
// Storage Adapter
// ============================================================================

export interface ListRunsOptions {
  limit?: number;
  offset?: number;
  state?: TaskState | TaskState[];
}

/**
 * Promise-based storage adapter interface
 * This is the user-facing interface for implementing storage adapters
 */
export interface StorageAdapter {
  // Runs
  createRun(input: CreateRunInput): Promise<Run>;
  updateRun(runId: string, updates: UpdateRunInput): Promise<Run>;
  getRun(runId: string): Promise<Run | null>;
  listRuns(taskId: string, options?: ListRunsOptions): Promise<Run[]>;

  // Locks
  acquireLock(runId: string, timeout: number): Promise<boolean>;
  renewLock(runId: string, timeout: number): Promise<boolean>;
  releaseLock(runId: string): Promise<void>;
  getZombieRuns(taskIds: string[]): Promise<Run[]>;

  // Check for active runs (for preventOverlap)
  hasActiveRun(taskId: string): Promise<boolean>;

  // Logs
  appendLog(
    runId: string,
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>
  ): Promise<void>;
  getLogs(
    runId: string,
    options?: { limit?: number; offset?: number }
  ): Promise<LogEntry[]>;
}

// ============================================================================
// Effect-based Storage Adapter (Internal)
// ============================================================================

/**
 * Effect-based storage adapter interface
 * Used internally by the executor for better error handling
 */
export interface EffectStorageAdapter {
  // Runs
  createRun(input: CreateRunInput): Effect.Effect<Run, StorageError>;
  updateRun(
    runId: string,
    updates: UpdateRunInput
  ): Effect.Effect<Run, RunNotFoundError | StorageError>;
  getRun(runId: string): Effect.Effect<Run | null, StorageError>;
  listRuns(
    taskId: string,
    options?: ListRunsOptions
  ): Effect.Effect<Run[], StorageError>;

  // Locks - returns success/failure rather than throwing
  acquireLock(
    runId: string,
    timeout: number
  ): Effect.Effect<boolean, StorageError>;
  renewLock(
    runId: string,
    timeout: number
  ): Effect.Effect<boolean, StorageError>;
  releaseLock(runId: string): Effect.Effect<void, StorageError>;
  getZombieRuns(taskIds: string[]): Effect.Effect<Run[], StorageError>;

  // Check for active runs
  hasActiveRun(taskId: string): Effect.Effect<boolean, StorageError>;

  // Logs
  appendLog(
    runId: string,
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>
  ): Effect.Effect<void, StorageError>;
  getLogs(
    runId: string,
    options?: { limit?: number; offset?: number }
  ): Effect.Effect<LogEntry[], StorageError>;
}

// ============================================================================
// HTTP Handler Types
// ============================================================================

export interface MaintenanceTasksConfig {
  storage: StorageAdapter;
  basePath?: string; // defaults to /maintenance
  lockTimeout?: number; // default lock timeout in seconds
}

export interface HttpRequest {
  method: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
}

export interface HttpResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

export type HttpHandler = (request: HttpRequest) => Promise<HttpResponse>;
