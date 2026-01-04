# Architecture Overview

Understanding how the example is structured and how the pieces fit together.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                          Browser (Client)                        │
│  ┌────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │ Dashboard  │  │  Task Detail │  │  Run Detail (Live Logs) │ │
│  │  (Server)  │  │   (Server)   │  │  (Client Polling)       │ │
│  └────────────┘  └──────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTP / React Server Components
                              │
┌─────────────────────────────────────────────────────────────────┐
│                      Next.js App (Server)                        │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    API Routes Layer                       │  │
│  │                                                            │  │
│  │  /api/maintenance/tasks          → List all tasks        │  │
│  │  /api/maintenance/tasks/:id      → Task details          │  │
│  │  /api/maintenance/tasks/:id/runs → Start run             │  │
│  │  /api/maintenance/runs/:id       → Run status            │  │
│  │  /api/maintenance/runs/:id/logs  → Run logs              │  │
│  │  /api/maintenance/runs/:id/pause → Pause/Resume/Cancel   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   Task Executor                           │  │
│  │                                                            │  │
│  │  • Manages task lifecycle (pending → running → complete) │  │
│  │  • Handles locking for distributed execution             │  │
│  │  • Throttles concurrent operations                       │  │
│  │  • Tracks progress and logs                              │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Storage Adapter                          │  │
│  │                (Drizzle SQLite)                           │  │
│  │                                                            │  │
│  │  • Run CRUD operations                                    │  │
│  │  • Log storage and retrieval                             │  │
│  │  • Lock acquisition and renewal                          │  │
│  │  • Zombie run detection                                  │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ Drizzle ORM
                              │
┌─────────────────────────────────────────────────────────────────┐
│                       SQLite Database                            │
│                                                                   │
│  maintenance_runs    → Task execution state                     │
│  maintenance_logs    → Task execution logs                      │
│  users               → Blog authors/commenters                  │
│  posts               → Blog posts                               │
│  comments            → User comments                            │
│  tags                → Post categories                          │
│  post_tags           → Post-tag relationships                   │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### Starting a Task Run

```
1. User clicks "Start Run" in UI
   ↓
2. Client calls POST /api/maintenance/tasks/:id/runs
   ↓
3. API handler validates and calls executor.startRun()
   ↓
4. Executor:
   a. Creates run record (state: pending)
   b. Validates parameters
   c. Acquires lock
   d. Calls task's collect() phase
   e. Updates state to "running"
   f. Processes items with task's process() phase
   g. Updates progress (tickCount/tickTotal)
   h. Logs to database
   i. Updates state to "completed" (or "failed")
   j. Releases lock
   ↓
5. API returns run ID to client
   ↓
6. Client redirects to /runs/:id
   ↓
7. RunDetail component polls for updates and streams logs
```

### Real-time Updates

```
Client (Browser)
  ↓
  ├─ useRunPolling hook
  │  └─ setInterval(fetchRun, 2000ms)
  │     └─ GET /api/maintenance/runs/:id
  │
  └─ useLogsPolling hook
     └─ setInterval(fetchLogs, 1000ms)
        └─ GET /api/maintenance/runs/:id/logs
```

## Component Hierarchy

```
app/
├── layout.tsx                    # Root layout with ThemeProvider
│
├── page.tsx                      # Dashboard page
│   └── <Dashboard />             # Server Component
│       └── <TaskCard />          # Shows each task
│           └── <StartRunForm />  # Client Component (form)
│
├── tasks/[taskId]/page.tsx       # Task detail page
│   └── <TaskDetail />            # Server Component
│       ├── Task metadata
│       ├── <StartRunForm />      # Start new run
│       └── <RunList />           # Recent runs table
│
├── runs/[runId]/page.tsx         # Run detail page
│   └── <RunDetail />             # Server Component
│       ├── Run metadata
│       ├── <RunControls />       # Client Component (pause/resume/cancel)
│       ├── Progress bar
│       └── <LogStream />         # Client Component (real-time logs)
│
└── blog-stats/page.tsx           # Blog statistics page
    └── Database queries + display
```

## Task Execution Flow

### Collection Phase

```typescript
async collect({ params, logger }) {
  // 1. Query database for items to process
  const items = await db.select()...;
  
  // 2. Log what we found
  logger.info(`Found ${items.length} items`);
  
  // 3. Return items to process
  return items;
}
```

### Process Phase

```typescript
async process({ item, params, logger, tick }) {
  // 1. Log what we're doing
  logger.info(`Processing ${item.id}`);
  
  // 2. Do the work
  await db.update()...;
  
  // 3. Report progress
  tick();
  
  // 4. Log completion
  logger.info(`✓ Done`);
}
```

## Database Schema Design

### Maintenance Tables

```
maintenance_runs
├── id (PK)
├── taskId              → Which task is running
├── state               → pending/running/paused/completed/failed
├── params (JSON)       → Task parameters
├── cursor              → For resumable tasks
├── tickCount           → Items processed
├── tickTotal           → Total items
├── lockedAt            → For distributed locking
├── lockTimeout         → Lock expiration
├── errorMessage        → If failed
├── timestamps
└── indexes on (taskId, state)

maintenance_logs
├── id (PK)
├── runId (FK) → CASCADE
├── level               → debug/info/warn/error
├── message             → Log message
├── data (JSON)         → Structured data
├── createdAt
└── indexes on (runId, createdAt)
```

### Application Tables (Blog)

```
users → posts → comments
  │       │
  │       └─→ post_tags ←─ tags
  │
  └─→ comments (as author)
```

## Key Design Patterns

### 1. Server Components First

Default to Server Components for initial render, only use Client Components for interactivity:

```tsx
// Server Component (default)
export default async function TaskDetail() {
  const task = await fetchTask();
  return (
    <div>
      {/* Server-rendered content */}
      <StartRunForm taskId={task.id} /> {/* Client Component island */}
    </div>
  );
}
```

### 2. Progressive Enhancement

Works without JavaScript, enhanced with it:

```tsx
<form action={serverAction}>  {/* Works without JS */}
  <button onClick={clientValidation}>Submit</button>  {/* Enhanced with JS */}
</form>
```

### 3. Optimistic Updates with Polling

Instead of WebSockets, use polling for simplicity:

```typescript
useEffect(() => {
  const interval = setInterval(() => {
    fetchLatestData();
  }, 1000);
  return () => clearInterval(interval);
}, []);
```

### 4. Type-safe Database Queries

Drizzle provides full type safety:

```typescript
const result = await db
  .select({
    id: posts.id,
    title: posts.title,  // TypeScript knows these fields exist
  })
  .from(posts)
  .where(eq(posts.status, "published"));  // Type-safe where clause
  
// result is typed as { id: string; title: string }[]
```

## Performance Considerations

### Database

- **Indexes** on frequently queried columns (taskId, state, createdAt)
- **WAL mode** for better concurrent access
- **Connection pooling** (not needed for SQLite, but important for Postgres/MySQL)

### Tasks

- **Throttling** prevents overwhelming the database
- **maxConcurrency** limits parallel operations
- **minTime** prevents rate limiting

### UI

- **Server Components** reduce JavaScript bundle size
- **Polling intervals** balanced for responsiveness vs. server load
- **Pagination** for large result sets

## Security Considerations

### API Routes

Currently open. For production, add:

```typescript
// Middleware for authentication
export async function middleware(request: Request) {
  const session = await getSession(request);
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }
}
```

### Task Parameters

Validate all user input:

```typescript
async validate(params) {
  if (!params.daysOld || params.daysOld < 1) {
    throw new Error("Invalid parameters");
  }
}
```

### SQL Injection

Drizzle ORM protects against SQL injection by using parameterized queries.

## Testing Strategy

### Unit Tests

Test individual task logic:

```typescript
describe("archiveOldPostsTask", () => {
  it("should archive posts older than threshold", async () => {
    // Test collect phase
    // Test process phase
  });
});
```

### Integration Tests

Test with real database:

```typescript
describe("Task Execution", () => {
  it("should complete a full run", async () => {
    const runId = await executor.startRun("archive-old-posts", params);
    const run = await executor.storage.getRun(runId);
    expect(run.state).toBe("completed");
  });
});
```

### E2E Tests

Test full user flows with Playwright:

```typescript
test("user can start and monitor a task run", async ({ page }) => {
  await page.goto("/");
  await page.click("text=Archive Old Posts");
  await page.click("text=Start New Run");
  // ... etc
});
```

## Deployment

### Single Server

SQLite works great for single-server deployments. Just ensure:

1. Database file is persisted (not in ephemeral storage)
2. Backups are configured
3. WAL mode is enabled

### Multi-Server (Requires Different DB)

For multi-server deployments, switch to:

- **PostgreSQL** - Better for high concurrency
- **MySQL** - Another solid option
- Use the respective Drizzle adapter

### Serverless

SQLite doesn't work well in serverless. Use:

- **Turso** (LibSQL) - SQLite for edge
- **PlanetScale** - MySQL for serverless
- **Neon** - Postgres for serverless

## Monitoring

### Logs

All task execution is logged to `maintenance_logs` table.

### Metrics to Track

- Task run duration
- Success/failure rate
- Items processed per run
- Error patterns

### Alerting

Set up alerts for:

- Failed runs
- Long-running tasks
- High error rates
- Zombie runs (stuck in running state)

## Further Reading

- [Drizzle ORM Docs](https://orm.drizzle.team)
- [Next.js App Router](https://nextjs.org/docs/app)
- [SQLite Best Practices](https://www.sqlite.org/bestpractice.html)
- [Task Pattern Documentation](../../packages/core/README.md)

