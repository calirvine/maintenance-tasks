# @ts-maintenance-tasks/nextjs

Next.js integration for TypeScript maintenance tasks with production-ready UI components.

## Features

- 🎨 **Beautiful UI** - Production-ready components with Tailwind CSS and Shadcn/ui
- 🌙 **Dark Mode** - Built-in dark mode support with next-themes
- ⚛️ **React Server Components** - Server-first architecture for better performance
- 🎯 **Type-safe** - Full TypeScript support with type inference
- 🧩 **Flexible** - Styled components, headless primitives, or build your own
- 📊 **Real-time Updates** - Live progress tracking and log streaming
- 🔧 **Zero Config** - Works out of the box with sensible defaults

## Installation

```bash
npm install @ts-maintenance-tasks/nextjs
# or
pnpm add @ts-maintenance-tasks/nextjs
# or
bun add @ts-maintenance-tasks/nextjs
```

## Quick Start

### 1. Set up the API handler

Create an API route handler at `app/api/maintenance/[...path]/route.ts`:

```typescript
import { createNextHandlers } from "@ts-maintenance-tasks/nextjs";
import { taskRegistry } from "@/lib/maintenance/registry";
import { storage } from "@/lib/maintenance/storage";

export const { GET, POST } = createNextHandlers({
  storage,
  registry: taskRegistry,
  basePath: "/api/maintenance",
});
```

### 2. Add ThemeProvider to your layout

Wrap your app with the `ThemeProvider` in `app/layout.tsx`:

```typescript
import { ThemeProvider } from "@ts-maintenance-tasks/nextjs";
import "@ts-maintenance-tasks/nextjs/styles/globals.css";

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 3. Create dashboard page

Create a dashboard page at `app/maintenance/page.tsx`:

```typescript
import { Dashboard } from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default function MaintenancePage() {
  return (
    <Dashboard 
      storage={storage} 
      tasks={taskRegistry.listAll()} 
    />
  );
}
```

That's it! You now have a fully functional maintenance tasks dashboard with direct database access (no HTTP overhead).

## Components

### Server Components (Styled)

Production-ready styled components that work out of the box:

#### Dashboard

List all registered tasks with stats:

```typescript
import { Dashboard } from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default function Page() {
  return (
    <Dashboard 
      storage={storage} 
      tasks={taskRegistry.listAll()} 
    />
  );
}
```

#### TaskDetail

View task information and start new runs:

```typescript
import { TaskDetail } from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default function Page({ params }: { params: { taskId: string } }) {
  return (
    <TaskDetail 
      storage={storage}
      tasks={taskRegistry.listAll()}
      taskId={params.taskId} 
    />
  );
}
```

#### RunDetail

Monitor run progress with live logs:

```typescript
import { RunDetail } from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default function Page({ params }: { params: { runId: string } }) {
  return (
    <RunDetail 
      storage={storage}
      tasks={taskRegistry.listAll()}
      runId={params.runId} 
    />
  );
}
```

### Client Components

Interactive components for forms, controls, and real-time updates:

- `StartRunForm` - Form to start a new task run
- `RunControls` - Pause/Resume/Cancel buttons
- `LogStream` - Live log streaming with polling
- `TaskSearch` - Search and filter tasks
- `ThemeToggle` - Dark/light mode toggle

### Headless Primitives

Build completely custom UIs with render props:

```typescript
import { DashboardPrimitive, getTasks } from "@ts-maintenance-tasks/nextjs";

export default async function CustomDashboard() {
  const tasks = await getTasks();

  return (
    <DashboardPrimitive tasks={tasks}>
      {({ tasks, stats }) => (
        <div className="space-y-8">
          <h1>{stats.total} Tasks</h1>
          {/* Your custom UI */}
        </div>
      )}
    </DashboardPrimitive>
  );
}
```

## Server-side Data Fetching

Use these functions in Server Components with direct storage access:

```typescript
import {
  getTasks,
  getTask,
  getRun,
  getTaskRuns,
  getLogs,
} from "@ts-maintenance-tasks/nextjs/server";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

const taskDefinitions = taskRegistry.listAll();

// Get all tasks with stats
const tasks = await getTasks(storage, taskDefinitions);

// Get a specific task
const task = await getTask(storage, taskDefinitions, "my-task");

// Get runs for a task
const runs = await getTaskRuns(storage, "my-task", { limit: 20 });

// Get a specific run
const run = await getRun(storage, "run-id");

// Get logs for a run
const logs = await getLogs(storage, "run-id", { limit: 100 });
```

**Performance Note:** These functions access the database directly (no HTTP overhead) for optimal performance.

## Server Actions

Use these for mutations (Client Components):

```typescript
"use client";

import {
  startRunAction,
  pauseRunAction,
  resumeRunAction,
  cancelRunAction,
} from "@ts-maintenance-tasks/nextjs/actions";

// Start a new run
await startRunAction("task-id", { param: "value" });

// Control run execution
await pauseRunAction("run-id");
await resumeRunAction("run-id");
await cancelRunAction("run-id");
```

## Styling

The package uses Tailwind CSS and Shadcn/ui components. Customize by:

1. **CSS Variables** - Modify colors in your `globals.css`
2. **Tailwind Config** - Override theme settings
3. **className Prop** - Pass custom classes to components
4. **Shadcn Components** - Modify the component files directly

### Import Tailwind Preset

```typescript
// tailwind.config.ts
import { maintenanceTasksPreset } from "@ts-maintenance-tasks/nextjs/tailwind";

export default {
  presets: [maintenanceTasksPreset],
  content: [
    "./app/**/*.{ts,tsx}",
    "./node_modules/@ts-maintenance-tasks/nextjs/**/*.{js,ts,jsx,tsx}",
  ],
};
```

## TypeScript

Full TypeScript support with exported types:

```typescript
import type {
  TaskDefinition,
  Run,
  TaskState,
  LogEntry,
  TaskWithStats,
} from "@ts-maintenance-tasks/nextjs";
```

## Environment Variables

Set the base URL for API requests:

```env
# .env.local
NEXT_PUBLIC_API_URL=http://localhost:3000
```

## Examples

### Custom Dashboard Layout

```typescript
import { Dashboard, ThemeToggle } from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default function MaintenancePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="container flex items-center justify-between py-4">
          <h1 className="text-2xl font-bold">Maintenance Tasks</h1>
          <ThemeToggle />
        </div>
      </header>
      <main className="container py-8">
        <Dashboard 
          storage={storage}
          tasks={taskRegistry.listAll()}
        />
      </main>
    </div>
  );
}
```

### Custom Task Detail with Primitives

```typescript
import {
  TaskDetailPrimitive,
  StartRunForm,
  Card,
  Badge,
} from "@ts-maintenance-tasks/nextjs";
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

export default async function TaskPage({ params }) {
  return (
    <TaskDetailPrimitive 
      storage={storage}
      tasks={taskRegistry.listAll()}
      taskId={params.taskId}
    >
      {({ task, runs, stats }) => (
        <div className="space-y-8">
          {task && (
            <>
              {/* Your custom layout */}
              <div>
                <h1>{task.description}</h1>
                <Badge>{stats.active} active</Badge>
              </div>

              <Card>
                <StartRunForm taskId={task.id} paramsSchema={task.paramsSchema} />
              </Card>

              {/* Your custom runs table */}
            </>
          )}
        </div>
      )}
    </TaskDetailPrimitive>
  );
}
```

## License

MIT

## More Information

- [Core Package Documentation](../core/README.md)
- [GitHub Repository](https://github.com/yourusername/ts-maintenance-tasks)
- [Examples](../../examples/)

