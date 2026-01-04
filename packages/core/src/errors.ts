import { Data } from "effect";

// ============================================================================
// Storage Errors
// ============================================================================

/**
 * Error when a run is not found
 */
export class RunNotFoundError extends Data.TaggedError("RunNotFoundError")<{
  readonly runId: string;
}> {
  get message() {
    return `Run "${this.runId}" not found`;
  }
}

/**
 * Error when a task is not found
 */
export class TaskNotFoundError extends Data.TaggedError("TaskNotFoundError")<{
  readonly taskId: string;
}> {
  get message() {
    return `Task "${this.taskId}" not found`;
  }
}

/**
 * Error when a lock cannot be acquired
 */
export class LockAcquisitionError extends Data.TaggedError("LockAcquisitionError")<{
  readonly runId: string;
}> {
  get message() {
    return `Failed to acquire lock for run "${this.runId}"`;
  }
}

/**
 * Error when a lock cannot be renewed
 */
export class LockRenewalError extends Data.TaggedError("LockRenewalError")<{
  readonly runId: string;
}> {
  get message() {
    return `Failed to renew lock for run "${this.runId}"`;
  }
}

// ============================================================================
// Validation Errors
// ============================================================================

/**
 * Error when params validation fails
 */
export class ParamsValidationError extends Data.TaggedError("ParamsValidationError")<{
  readonly message: string;
  readonly issues: ReadonlyArray<{ path?: string; message: string }>;
}> {}

// ============================================================================
// Execution Errors
// ============================================================================

/**
 * Error when a task is in an invalid state for the requested operation
 */
export class InvalidStateError extends Data.TaggedError("InvalidStateError")<{
  readonly runId: string;
  readonly currentState: string;
  readonly operation: string;
}> {
  get message() {
    return `Cannot ${this.operation} run in state "${this.currentState}"`;
  }
}

/**
 * Error when overlap prevention blocks a new run
 */
export class OverlapError extends Data.TaggedError("OverlapError")<{
  readonly taskId: string;
}> {
  get message() {
    return `Task "${this.taskId}" already has an active run and preventOverlap is enabled`;
  }
}

/**
 * Error during task execution (wraps the underlying error)
 */
export class TaskExecutionError extends Data.TaggedError("TaskExecutionError")<{
  readonly runId: string;
  readonly cause: unknown;
}> {
  get message() {
    return this.cause instanceof Error
      ? this.cause.message
      : String(this.cause);
  }

  get stack() {
    return this.cause instanceof Error ? this.cause.stack : undefined;
  }
}

// ============================================================================
// Storage Errors (generic)
// ============================================================================

/**
 * Generic storage error for database/adapter failures
 */
export class StorageError extends Data.TaggedError("StorageError")<{
  readonly operation: string;
  readonly cause: unknown;
}> {
  get message() {
    return `Storage error during ${this.operation}: ${
      this.cause instanceof Error ? this.cause.message : String(this.cause)
    }`;
  }
}

// ============================================================================
// Union Types
// ============================================================================

/**
 * All possible errors when starting a run
 */
export type StartRunError =
  | TaskNotFoundError
  | ParamsValidationError
  | OverlapError
  | StorageError;

/**
 * All possible errors when executing a run
 */
export type ExecuteError =
  | RunNotFoundError
  | LockAcquisitionError
  | LockRenewalError
  | TaskExecutionError
  | StorageError;

/**
 * All possible errors when pausing a run
 */
export type PauseError =
  | RunNotFoundError
  | InvalidStateError
  | StorageError;

/**
 * All possible errors when resuming a run
 */
export type ResumeError =
  | RunNotFoundError
  | TaskNotFoundError
  | InvalidStateError
  | StorageError
  | ExecuteError;

/**
 * All possible errors when cancelling a run
 */
export type CancelError =
  | RunNotFoundError
  | InvalidStateError
  | StorageError;
