// Schema exports
export {
  maintenanceRuns,
  maintenanceLogs,
  type NewMaintenanceRun,
  type MaintenanceRun,
  type NewMaintenanceLog,
  type MaintenanceLog,
} from "./schema";

// Adapter exports
export {
  DrizzlePgStorageAdapter,
  createDrizzlePgAdapter,
  type DrizzlePgAdapterConfig,
  // Backwards compatibility
  DrizzleStorageAdapter,
  createDrizzleAdapter,
  type DrizzleAdapterConfig,
} from "./adapter";
