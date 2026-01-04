# Next.js SQLite Maintenance Tasks Example

A complete example demonstrating how to use `@ts-maintenance-tasks` in a Next.js application with SQLite database.

## Overview

This example implements a blog/CMS system with realistic data structures and maintenance tasks to manage that data. It showcases:

- ✅ **Next.js 15** with App Router
- ✅ **SQLite** database with **Drizzle ORM**
- ✅ **5 realistic maintenance tasks** for data management
- ✅ **Beautiful dashboard** using the `@ts-maintenance-tasks/nextjs` components
- ✅ **Dark mode** support
- ✅ **Real-time progress tracking** for running tasks

## Database Schema

The example includes a realistic blog/CMS data structure:

### Tables

- **users** - Blog authors and commenters
- **posts** - Blog posts with status (draft/published/archived)
- **comments** - User comments with spam detection
- **tags** - Post categorization
- **post_tags** - Many-to-many relationship between posts and tags
- **maintenance_runs** - Task execution tracking
- **maintenance_logs** - Task execution logs

## Maintenance Tasks

### 1. Archive Old Posts

**Task ID:** `archive-old-posts`

Archives published posts that haven't been updated in a specified number of days.

**Parameters:**

```json
{
  "daysOld": 365,
  "dryRun": false
}
```

**Use Cases:**

- Clean up outdated content
- Manage content lifecycle
- Improve content quality

---

### 2. Cleanup Spam Comments

**Task ID:** `cleanup-spam-comments`

Deletes comments marked as spam (and optionally unapproved comments).

**Parameters:**

```json
{
  "deleteSpam": true,
  "alsoDeleteUnapproved": false
}
```

**Use Cases:**

- Remove spam content
- Moderate comments
- Clean up database

---

### 3. Update Post View Counts

**Task ID:** `update-post-view-counts`

Batch updates view counts for posts (simulated - in production this would aggregate from analytics).

**Parameters:**

```json
{
  "incrementBy": 10,
  "onlyPublished": true
}
```

**Use Cases:**

- Sync analytics data
- Update statistics
- Batch processing example

---

### 4. Generate Post Excerpts

**Task ID:** `generate-post-excerpts`

Auto-generates excerpts for posts that don't have one by extracting the first 200 characters of content.

**Parameters:** None

**Use Cases:**

- Fix missing metadata
- Content migration
- Automated content enhancement

---

### 5. Cleanup Inactive Users

**Task ID:** `cleanup-inactive-users`

Flags or deletes users who haven't logged in for a specified period.

**Parameters:**

```json
{
  "inactiveDays": 365,
  "deleteUsers": false,
  "onlyFlagged": false
}
```

**Use Cases:**

- GDPR compliance
- User account management
- Database cleanup

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- npm/yarn/pnpm/bun

### Installation

1. **Install dependencies:**

```bash
cd examples/nextjs-sqlite
bun install  # or npm install
```

2. **Generate database schema:**

```bash
bun run db:generate  # or npm run db:generate
```

3. **Create and migrate database:**

```bash
bun run db:push  # or npm run db:push
```

4. **Seed the database with sample data:**

```bash
bun run db:seed  # or npm run db:seed
```

This will create:

- 5 users (including one inactive)
- 6 blog posts (published, draft, and archived)
- 6 tags
- Multiple comments (including spam examples)

### Running the App

```bash
bun run dev  # or npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the dashboard.

> **Note:** If port 3000 is in use, Next.js will automatically use the next available port (e.g., 3002).

## Project Structure

```
nextjs-sqlite/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── api/
│   │   │   └── maintenance/      # API routes for tasks
│   │   ├── tasks/[taskId]/       # Task detail page
│   │   ├── runs/[runId]/         # Run detail page
│   │   ├── blog-stats/           # Blog statistics page
│   │   ├── layout.tsx            # Root layout
│   │   ├── page.tsx              # Dashboard home
│   │   └── globals.css           # Global styles
│   ├── db/
│   │   ├── schema.ts             # Drizzle schema definitions
│   │   ├── index.ts              # Database connection
│   │   ├── migrate.ts            # Migration runner
│   │   └── seed.ts               # Seed data script
│   ├── tasks/
│   │   ├── archive-old-posts.ts
│   │   ├── cleanup-spam-comments.ts
│   │   ├── update-post-view-counts.ts
│   │   ├── generate-post-excerpts.ts
│   │   ├── cleanup-inactive-users.ts
│   │   └── index.ts              # Task exports
│   └── lib/
│       └── executor.ts            # Task executor setup
├── drizzle.config.ts              # Drizzle configuration
├── next.config.js                 # Next.js configuration
├── tailwind.config.ts             # Tailwind configuration
├── tsconfig.json                  # TypeScript configuration
└── package.json
```

## Using the Dashboard

### 1. View All Tasks

The home page shows all available maintenance tasks with statistics and quick actions.

### 2. Start a Task Run

1. Click on a task card or "View Details"
2. Click "Start New Run"
3. Enter parameters as JSON
4. Click "Start Run"

Example parameters for "Archive Old Posts":

```json
{
  "daysOld": 1095,
  "dryRun": true
}
```

### 3. Monitor Progress

- Real-time progress bars
- Live log streaming
- State management (pause/resume/cancel)

### 4. View Blog Statistics

Navigate to "View Blog Stats" to see:

- User counts (total and active)
- Post counts by status
- Comment statistics
- Top posts by views

## Development

### Database Commands

```bash
# Generate migration files
npm run db:generate

# Apply migrations
npm run db:migrate

# Push schema directly (development)
npm run db:push

# Open Drizzle Studio (database GUI)
npm run db:studio

# Re-seed the database
npm run db:seed
```

### Adding New Tasks

1. Create a new file in `src/tasks/`:

```typescript
// src/tasks/my-task.ts
import { defineTask } from "@ts-maintenance-tasks/core";
import { db } from "../db";

export const myTask = defineTask({
  id: "my-task",
  description: "Description of what this task does",

  async collect({ params, logger }) {
    // Fetch items to process
    return await db.select().from(myTable).all();
  },

  async process({ item, logger, tick }) {
    // Process each item
    logger.info(`Processing ${item.id}`);
    // ... do work ...
    tick(); // Report progress
  },

  throttle: {
    maxConcurrency: 5,
    minTime: 100,
  },
});
```

2. Export from `src/tasks/index.ts`:

```typescript
export { myTask } from "./my-task";
```

3. Register in `src/lib/executor.ts`:

```typescript
import * as tasks from "../tasks";

registerTasks([
  // ... existing tasks
  tasks.myTask,
]);
```

## Features Demonstrated

### Task Features

- ✅ Parameter validation
- ✅ Collection phase (fetch items to process)
- ✅ Process phase (handle each item)
- ✅ Progress tracking with `tick()`
- ✅ Structured logging (info, debug, warn, error)
- ✅ Throttling and concurrency control
- ✅ Dry-run support
- ✅ Error handling

### UI Features

- ✅ Server Components for initial render
- ✅ Client Components for interactivity
- ✅ Real-time polling for updates
- ✅ Dark mode with next-themes
- ✅ Responsive design
- ✅ Toast notifications
- ✅ Loading states
- ✅ Progress visualization

### Database Features

- ✅ Drizzle ORM with SQLite
- ✅ Type-safe queries
- ✅ Foreign key relationships
- ✅ Indexes for performance
- ✅ Timestamp handling
- ✅ JSON columns for flexible data
- ✅ Cascading deletes

## Deployment Considerations

### SQLite in Production

SQLite works great for:

- Small to medium traffic sites
- Single-server deployments
- Read-heavy workloads
- Development and testing

For production with multiple servers, consider:

- PostgreSQL with `@ts-maintenance-tasks/adapter-drizzle-pg`
- MySQL with `@ts-maintenance-tasks/adapter-drizzle-mysql`

### Environment Variables

For production, consider adding:

```env
# .env.local
DATABASE_URL=file:./sqlite.db
NODE_ENV=production
```

### Task Scheduling

This example shows the UI for running tasks manually. For scheduled tasks, integrate with:

- **Cron jobs** - Traditional server-side scheduling
- **GitHub Actions** - Scheduled workflows
- **Vercel Cron** - Serverless cron jobs
- **AWS EventBridge** - Cloud-native scheduling

Example API call for automation:

```bash
curl -X POST http://localhost:3000/api/maintenance/tasks/archive-old-posts/runs \
  -H "Content-Type: application/json" \
  -d '{"params": {"daysOld": 365, "dryRun": false}}'
```

## Learn More

- [Core Documentation](../../packages/core/README.md)
- [Next.js UI Components](../../packages/nextjs/README.md)
- [Drizzle SQLite Adapter](../../packages/adapter-drizzle-sqlite/README.md)
- [Next.js Documentation](https://nextjs.org/docs)
- [Drizzle ORM](https://orm.drizzle.team)

## License

MIT
