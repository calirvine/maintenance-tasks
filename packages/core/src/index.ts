// Types
export type {
  TaskState,
  TaskLogger,
  CollectionResult,
  CollectionContext,
  CollectionFn,
  ProcessContext,
  ProcessItemContext,
  ProcessFn,
  ProcessItemFn,
  ThrottleConfig,
  TaskDefinition,
  Run,
  CreateRunInput,
  UpdateRunInput,
  LogLevel,
  LogEntry,
  ListRunsOptions,
  StorageAdapter,
  EffectStorageAdapter,
  MaintenanceTasksConfig,
  HttpRequest,
  HttpResponse,
  HttpHandler,
} from "./types";

// Builder
export { defineTask } from "./builder";

// Registry
export {
  TaskRegistry,
  taskRegistry,
  registerTask,
  registerTasks,
  getTask,
  getTaskOrThrow,
} from "./registry";

// Executor
export {
  TaskExecutor,
  createExecutor,
  type ExecutorConfig,
  type StartRunOptions,
  type ExecuteResult,
  type AnyTaskDefinition,
} from "./executor";

// Storage Adapters
export { MemoryStorageAdapter } from "./memory-adapter";

// Effect utilities
export { wrapStorageAdapter } from "./storage-effect";

// Errors (for Effect users who want typed errors)
export {
  RunNotFoundError,
  TaskNotFoundError,
  LockAcquisitionError,
  LockRenewalError,
  ParamsValidationError,
  InvalidStateError,
  OverlapError,
  TaskExecutionError,
  StorageError,
  type StartRunError,
  type ExecuteError,
  type PauseError,
  type ResumeError,
  type CancelError,
} from "./errors";

// HTTP Handler
export {
  createHandler,
  type CreateHandlerOptions,
  type HandlerContext,
} from "./http/handler";
