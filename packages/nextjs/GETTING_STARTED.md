# Getting Started with @ts-maintenance-tasks/nextjs

## Installation

```bash
npm install @ts-maintenance-tasks/core @ts-maintenance-tasks/nextjs @ts-maintenance-tasks/adapter-drizzle-sqlite
```

## 1. Define Your Tasks

```typescript
// src/tasks/cleanup-old-posts.ts
import { defineTask } from "@ts-maintenance-tasks/core";
import { z } from "zod";
import { db } from "@/db";

export const cleanupOldPostsTask = defineTask("cleanup-old-posts")
  .description("Archive posts older than a specified number of days")
  .params(z.object({
    daysOld: z.number().min(1),
  }))
  .collection(async ({ params, cursor }) => {
    // ... fetch items
  })
  .process(async ({ item, logger }) => {
    // ... process each item
  })
  .build();
```

## 2. Create Maintenance Config

```typescript
// src/lib/maintenance.ts
import { createMaintenanceTasks } from "@ts-maintenance-tasks/nextjs";
import { createDrizzleSQLiteAdapter } from "@ts-maintenance-tasks/adapter-drizzle-sqlite";
import { db } from "@/db";
import { cleanupOldPostsTask, updateViewCountsTask } from "@/tasks";

export const maintenance = createMaintenanceTasks({
  adapter: createDrizzleSQLiteAdapter({ db }),
  tasks: [cleanupOldPostsTask, updateViewCountsTask],
});
```

## 3. Create API Route

```typescript
// src/app/api/maintenance/[...path]/route.ts
import { maintenance } from "@/lib/maintenance";

export const GET = maintenance.handler;
export const POST = maintenance.handler;
```

## 4. Create Pages

```typescript
// src/app/maintenance/[[...path]]/page.tsx
import { createMaintenancePages } from "@ts-maintenance-tasks/nextjs";
import { maintenance } from "@/lib/maintenance";

export default createMaintenancePages(maintenance);
```

## 5. Add Theme Provider & Tailwind

```typescript
// src/app/layout.tsx
import { ThemeProvider, Toaster } from "@ts-maintenance-tasks/nextjs";

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
```

```typescript
// tailwind.config.ts
import { maintenanceTasksPreset } from "@ts-maintenance-tasks/nextjs/tailwind";

export default {
  presets: [maintenanceTasksPreset],
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    "./node_modules/@ts-maintenance-tasks/nextjs/dist/**/*.js",
  ],
};
```

## Done!

Navigate to `/maintenance` to see your dashboard.

---

## Customizing Pages

Need custom layouts or metadata? Define individual pages and the catchall handles the rest:

```typescript
// src/app/maintenance/page.tsx - Custom dashboard with metadata
import { Dashboard } from "@ts-maintenance-tasks/nextjs";
import { maintenance } from "@/lib/maintenance";

export const metadata = { title: "Admin - Maintenance Tasks" };

export default function Page() {
  return (
    <div className="my-custom-layout">
      <Dashboard 
        storage={maintenance.storage} 
        tasks={maintenance.tasks} 
        basePath={maintenance.basePath} 
      />
    </div>
  );
}

// The catchall still handles /maintenance/tasks/[id] and /maintenance/runs/[id]
```

## Using Direct Actions

For server actions that skip the HTTP round-trip, use the methods on `maintenance`:

```typescript
// src/lib/actions.ts
"use server";

import { maintenance } from "@/lib/maintenance";
import { revalidatePath } from "next/cache";

export async function startTask(taskId: string, params?: unknown) {
  const result = await maintenance.startRun(taskId, params);
  revalidatePath("/maintenance");
  return result;
}

export async function pauseTask(runId: string) {
  const result = await maintenance.pauseRun(runId);
  revalidatePath("/maintenance");
  return result;
}
```
