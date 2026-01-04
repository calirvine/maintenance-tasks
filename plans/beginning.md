## Foreword

We are creating a maintenance task library for multiple typescript backends. We aim to be maximally compatible with multiple frameworks via easy wrappers. For inspiration we will use [Shopify/maintenance_tasks](https://github.com/Shopify/maintenance_tasks).

## Glossary

- **Maintenance task**: A task that can be run in the background, usually via an admin only UI for one off or infrequent clean up tasks. Some common use cases would be adding a value to a new column in a database before switching it to not nullable, fixing records that sometimes get into a broken state, cleaning up orphaned records in a table

## Packages

| Package | npm name | Description |
|---------|----------|-------------|
| Core | `@ts-maintenance-tasks/core` | Main runtime - task builder, registry, executor, HTTP handler |
| Drizzle PostgreSQL | `@ts-maintenance-tasks/adapter-drizzle-pg` | Drizzle ORM PostgreSQL storage adapter with schema |
| Drizzle MySQL | `@ts-maintenance-tasks/adapter-drizzle-mysql` | Drizzle ORM MySQL storage adapter with schema |
| Drizzle SQLite | `@ts-maintenance-tasks/adapter-drizzle-sqlite` | Drizzle ORM SQLite storage adapter with schema |
| Next.js | `@ts-maintenance-tasks/nextjs` | Next.js route handler wrapper and RSC UI components |

## Architecture Decisions

### Task Registration
Tasks are **explicitly registered** (not auto-discovered) to simplify compatibility across different runtimes.

### Locking & Resumability
- Each run acquires a **lock with configurable timeout**
- Each batch **renews the lease** on the lock
- A **cron endpoint** (`POST /cron/tick`) resumes "zombie" runs (locked but exceeded timeout)
- Lock is **per-run** (multiple runs of same task allowed unless `preventOverlap` is enabled)

### Validation
Uses **Standard Schema** for parameter validation, making the library agnostic to validation libraries (zod, valibot, arktype, etc.).

### Triggers
Simple **HTTP handler** that can be invoked by cron, queue (SQS, etc.), or manual curl. Framework adapters wrap this handler.

### Logging
A `logger` is provided to the `process` method. Logging has **adapters** (database, external services). Implementation deferred but interface defined.

### Authentication/Authorization
Library provides **middleware hooks**. Documentation will cover alternatives (e.g., Next.js middleware).

### File Input
Stubbed as `.fileInput({ accept: '.csv' })` - captures intent, implementation deferred.

### Concurrency Control
Optional `preventOverlap()` prevents multiple concurrent runs of the same task.

### Effect Integration
The library uses **Effect** internally for structured error handling and resource management:

- **Typed errors**: `RunNotFoundError`, `LockAcquisitionError`, `OverlapError`, etc.
- **Resource management**: Lock cleanup via `Effect.acquireRelease`
- **Public API remains Promise-based** for ease of use
- **Effect-based API available** via `executor.startRunEffect()`, `executor.executeEffect()`, etc.
- **Storage adapters**: Promise-based interface, automatically wrapped for Effect internals via `wrapStorageAdapter()`

```typescript
// Promise-based (default)
const run = await executor.startRun(task, { params });
const result = await executor.execute(task, run);

// Effect-based (for Effect users)
import { Effect } from "effect";
const program = executor.startRunEffect(task, { params }).pipe(
  Effect.flatMap((run) => executor.executeEffect(task, run)),
  Effect.catchTag("OverlapError", (e) => ...)
);
await Effect.runPromise(program);
```

## Task Builder API

```typescript
import { defineTask } from '@ts-maintenance-tasks/core';
import { z } from 'zod'; // or any Standard Schema compliant validator

// Backfill a new column before making it NOT NULL
const backfillUserDisplayNames = defineTask('backfill-user-display-names')
  .description('Generate display names from first_name + last_name before migration')
  .params(z.object({
    separator: z.string().default(' '),
  }))
  .collection(async ({ cursor, params, logger }) => {
    const users = await db.users
      .where('display_name', 'is', null)
      .where('id', '>', cursor ?? 0)
      .limit(100);
    return {
      items: users,
      nextCursor: users.length > 0 ? users[users.length - 1].id : null,
    };
  })
  .process(async ({ item, params, logger }) => {
    const displayName = `${item.firstName}${params.separator}${item.lastName}`;
    await db.users.update(item.id, { displayName });
    logger.info('Updated user', { userId: item.id });
  })
  .build();

// Fix records in a broken state (with overlap prevention)
const fixOrphanedOrders = defineTask('fix-orphaned-orders')
  .description('Reassign orders with deleted users to the system account')
  .preventOverlap()
  .collection(async ({ cursor }) => {
    const orders = await db.query(`
      SELECT o.id FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      WHERE u.id IS NULL AND o.id > $1
      LIMIT 100
    `, [cursor ?? 0]);
    return {
      items: orders,
      nextCursor: orders.length > 0 ? orders[orders.length - 1].id : null,
    };
  })
  .process(async ({ item, logger }) => {
    await db.orders.update(item.id, { userId: SYSTEM_ACCOUNT_ID });
    logger.warn('Reassigned orphaned order', { orderId: item.id });
  })
  .build();

// One-off task (no collection)
const recalculateAllStats = defineTask('recalculate-all-stats')
  .description('Rebuild the stats materialized view after schema change')
  .noCollection()
  .process(async ({ logger }) => {
    logger.info('Refreshing materialized view...');
    await db.query('REFRESH MATERIALIZED VIEW CONCURRENTLY user_stats');
    logger.info('Done');
  })
  .build();
```

## Task States

| State | Description |
|-------|-------------|
| `pending` | Created but not started |
| `running` | Currently executing |
| `paused` | Manually paused, can resume |
| `interrupted` | System interrupted (timeout), will auto-resume via cron |
| `completed` | Finished successfully |
| `failed` | Terminated with error |
| `cancelled` | Manually cancelled |

## HTTP Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/tasks` | List all registered tasks |
| `GET` | `/tasks/:taskId` | Get task info + recent runs |
| `POST` | `/tasks/:taskId/runs` | Start a new run (body: params) |
| `GET` | `/runs/:runId` | Get run status/progress |
| `POST` | `/runs/:runId/pause` | Pause a running task |
| `POST` | `/runs/:runId/resume` | Resume a paused task |
| `POST` | `/runs/:runId/cancel` | Cancel a task |
| `POST` | `/cron/tick` | Resume zombie runs (called by cron) |

## Database Schema (Drizzle)

```typescript
export const maintenanceRuns = pgTable('maintenance_runs', {
  id: text('id').primaryKey(),
  taskId: text('task_id').notNull(),
  state: text('state').notNull(),
  params: jsonb('params'),
  cursor: text('cursor'),
  
  // Progress
  tickCount: integer('tick_count').default(0),
  tickTotal: integer('tick_total'),
  
  // Locking
  lockedAt: timestamp('locked_at'),
  lockTimeout: integer('lock_timeout'), // seconds
  
  // Metadata
  errorMessage: text('error_message'),
  errorStack: text('error_stack'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const maintenanceLogs = pgTable('maintenance_logs', {
  id: text('id').primaryKey(),
  runId: text('run_id').notNull().references(() => maintenanceRuns.id),
  level: text('level').notNull(),
  message: text('message').notNull(),
  data: jsonb('data'),
  createdAt: timestamp('created_at').defaultNow(),
});
```

## Execution Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                         HTTP Request                             │
│                  POST /tasks/:taskId/runs                        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  1. Validate params against task's Standard Schema               │
│  2. Check preventOverlap (if enabled, check for active runs)     │
│  3. Create run record (state: 'pending')                         │
│  4. Acquire lock with configured timeout                         │
│  5. Set state to 'running'                                       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      BATCH LOOP                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ 1. Check throttle condition (if configured)                │ │
│  │ 2. Fetch next batch via collection()                       │ │
│  │ 3. For each item: call process()                           │ │
│  │ 4. Update cursor + tickCount                               │ │
│  │ 5. Renew lock lease                                        │ │
│  │ 6. Check for pause/cancel signals                          │ │
│  │ 7. If more items && time remaining: continue               │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌──────────┐   ┌───────────┐   ┌───────────┐
        │ Complete │   │ Interrupt │   │  Error    │
        │ (done)   │   │ (timeout) │   │ (failed)  │
        └──────────┘   └───────────┘   └───────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │  Cron tick      │
                    │  resumes run    │
                    └─────────────────┘
```

## Package Structure

```
ts-maintenance-tasks/
├── package.json              # Workspace root
├── tsconfig.json             # Shared TS config
├── packages/
│   ├── core/                 # @ts-maintenance-tasks/core
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts              # Public exports
│   │       ├── types.ts              # Core types
│   │       ├── errors.ts             # Effect-based error types
│   │       ├── builder.ts            # defineTask builder
│   │       ├── registry.ts           # Task registry
│   │       ├── executor.ts           # Run execution engine (Effect-based)
│   │       ├── storage-effect.ts     # Wrap Promise adapters for Effect
│   │       ├── memory-adapter.ts     # In-memory adapter for testing
│   │       └── http/
│   │           └── handler.ts        # Generic HTTP handler
│   │
│   ├── adapter-drizzle-pg/   # @ts-maintenance-tasks/adapter-drizzle-pg
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── schema.ts             # PostgreSQL table definitions
│   │       └── adapter.ts            # StorageAdapter implementation
│   │
│   ├── adapter-drizzle-mysql/ # @ts-maintenance-tasks/adapter-drizzle-mysql
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── schema.ts             # MySQL table definitions
│   │       └── adapter.ts            # StorageAdapter implementation
│   │
│   ├── adapter-drizzle-sqlite/ # @ts-maintenance-tasks/adapter-drizzle-sqlite
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── schema.ts             # SQLite table definitions
│   │       └── adapter.ts            # StorageAdapter implementation
│   │
│   └── nextjs/               # @ts-maintenance-tasks/nextjs
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── handler.ts            # Next.js route handler wrapper
│           └── components/           # RSC UI (deferred)
│               └── index.ts
```

## Implementation Phases

### Phase 1: Core (MVP) - COMPLETE
- [x] Core types (Task, Run, TaskState, StorageAdapter)
- [x] Task builder with Standard Schema validation
- [x] Task registry
- [x] Executor with lock/lease renewal
- [x] Cursor persistence for resumability
- [x] In-memory storage adapter for testing
- [x] HTTP handler (framework-agnostic)

### Phase 2: Adapters - COMPLETE
- [x] Drizzle PostgreSQL storage adapter
- [x] Drizzle MySQL storage adapter
- [x] Drizzle SQLite storage adapter
- [x] Next.js integration package

### Phase 3: Enhancements - PARTIAL
- [x] File input support (stubbed)
- [x] Throttling support (implemented in executor)
- [ ] UI components (deferred)

## Considerations

- Serverless environments need a way to reliably complete batches with varying timeouts and other considerations. Batches should be self healing. Triggers should be fairly agnostic (i.e mount a route in a nextjs app that be triggered by a queue or a cron or simply curl in dev)
- Logs - should be buffered to a database with run-id or alternatively to an external data store such as datadog
