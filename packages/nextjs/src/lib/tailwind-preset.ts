/**
 * Tailwind CSS preset for maintenance tasks UI
 * 
 * @example
 * ```ts
 * import { maintenanceTasksPreset } from "@ts-maintenance-tasks/nextjs/tailwind";
 * 
 * export default {
 *   presets: [maintenanceTasksPreset],
 *   content: [
 *     "./app/**\/*.{ts,tsx}",
 *     "./node_modules/@ts-maintenance-tasks/nextjs/**\/*.{js,ts,jsx,tsx}",
 *   ],
 * };
 * ```
 */
export const maintenanceTasksPreset = {
  darkMode: ["class"] as const,
  theme: {
    extend: {
      colors: {
        // Task state colors
        pending: "hsl(var(--pending))",
        running: "hsl(var(--running))",
        paused: "hsl(var(--paused))",
        interrupted: "hsl(var(--interrupted))",
        completed: "hsl(var(--completed))",
        failed: "hsl(var(--failed))",
        cancelled: "hsl(var(--cancelled))",
      },
    },
  },
};

