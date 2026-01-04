// ============================================================================
// Unified Setup (Recommended)
// ============================================================================
export {
  createMaintenanceTasks,
  type MaintenanceTasksConfig,
  type MaintenanceTasks,
  type StartRunResult,
} from "./setup";

export { createMaintenancePages } from "./pages";

// ============================================================================
// Handler exports (Legacy - prefer createMaintenanceTasks)
// ============================================================================
export {
  createNextHandler,
  createNextHandlers,
  type CreateNextHandlerOptions,
} from "./handler";

// ============================================================================
// Server Components (Styled)
// ============================================================================
export {
  Dashboard,
  TaskDetail,
  RunDetail,
  TaskCard,
  RunList,
} from "./components/server/index";

// ============================================================================
// Client Components (Interactive)
// ============================================================================
export {
  StartRunForm,
  SchemaForm,
  RunControls,
  LogStream,
  TaskSearch,
  ThemeToggle,
} from "./components/client/index";

// ============================================================================
// Headless Primitives (Advanced Customization)
// ============================================================================
export {
  DashboardPrimitive,
  TaskDetailPrimitive,
  RunDetailPrimitive,
} from "./components/primitives/index";

// ============================================================================
// UI Components (Shadcn)
// ============================================================================
export * from "./components/ui/index";

// ============================================================================
// Theme Provider
// ============================================================================
export { ThemeProvider } from "./components/theme-provider";

// ============================================================================
// Hooks
// ============================================================================
export { useRunPolling, useLogsPolling } from "./hooks/use-run-polling";
export { useToast, toast } from "./hooks/use-toast";

// ============================================================================
// Utilities
// ============================================================================
export { cn } from "./lib/utils";
export * from "./lib/format";
export * from "./lib/schema";

// ============================================================================
// Re-export types from core
// ============================================================================
export type {
  TaskDefinition,
  AnyTaskDefinition,
  Run,
  TaskState,
  StorageAdapter,
  LogEntry,
  LogLevel,
  ListRunsOptions,
} from "@ts-maintenance-tasks/core";

// ============================================================================
// Local types
// ============================================================================
export type { TaskWithStats } from "./lib/server";
