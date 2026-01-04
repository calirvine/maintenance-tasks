import { createMaintenancePages } from "@ts-maintenance-tasks/nextjs";
import { maintenance } from "@/lib/maintenance";

export default createMaintenancePages(maintenance);
