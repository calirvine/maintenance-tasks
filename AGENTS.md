# AGENTS.md

This file contains guidelines and commands for agentic coding agents working in this TypeScript monorepo.

## Build, Lint & Test Commands

### Root Level Commands

```bash
# Build all packages
bun run build

# Type checking (primary lint command)
bun run typecheck

# Run all tests
bun run test

# Run specific test suites
bun run test:unit                    # Core package tests only
bun run test:integration             # All integration tests
bun run test:integration:sqlite      # SQLite adapter tests
bun run test:integration:postgres    # PostgreSQL adapter tests (with Docker)
bun run test:integration:mysql       # MySQL adapter tests (with Docker)

# Clean build artifacts
bun run clean
```

### Package Level Commands

Each package supports these commands:

```bash
# From any package directory
bun run build        # Build the package
bun run test         # Run package tests
bun run type-check   # Type check package only
```

### Example App Commands

```bash
# Next.js example (examples/nextjs-sqlite/)
npm run dev          # Start development server
npm run build        # Build for production
npm run lint         # Run Next.js linter
npm run db:generate  # Generate Drizzle migrations
npm run db:migrate   # Run database migrations
npm run db:push      # Push schema to database
npm run db:studio    # Open Drizzle Studio
npm run db:seed      # Seed database with sample data
npm run db:reset     # Reset database and reseed
npm run setup        # Full project setup
```

## Code Style Guidelines

### File & Naming Conventions

- **Files:** kebab-case (`run-controls.tsx`, `task-detail.tsx`)
- **Components:** PascalCase with descriptive names (`RunControls`, `StartRunForm`)
- **Types:** PascalCase with semantic suffixes (`StorageAdapter`, `TaskDefinition`, `ExecuteResult`)
- **Interfaces:** PascalCase (`TaskLogger`, `ProcessContext`)
- **Functions:** camelCase with descriptive verbs (`createExecutor`, `getTaskOrThrow`)
- **Constants:** SCREAMING_SNAKE_CASE for enums only
- **Error Classes:** PascalCase with "Error" suffix (`RunNotFoundError`, `TaskExecutionError`)

### Import Organization

```typescript
// 1. External dependencies first
import { Effect } from "effect";
import type { StandardSchemaV1 } from "@standard-schema/spec";

// 2. Internal packages with @ts-maintenance-tasks prefix
import type { StorageAdapter, Run } from "@ts-maintenance-tasks/core";

// 3. Relative imports for same package
import { maintenanceRuns, maintenanceLogs } from "./schema";
```

### TypeScript Configuration

- **Target:** ES2020 for wide compatibility
- **Module System:** ESNext with bundler resolution
- **Strict Mode:** Enabled with all strict flags
- **Additional Flags:** `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noUncheckedIndexedAccess`

### Error Handling Patterns

#### Effect-Based Error Handling

```typescript
// Union types for discriminated errors
export type StartRunError =
  | TaskNotFoundError
  | ParamsValidationError
  | OverlapError
  | StorageError;

// Effect-based API methods
startRunEffect(task: AnyTaskDefinition, options?: StartRunOptions): Effect.Effect<Run, StartRunError>

// Promise-based wrappers that throw
async startRun(task: AnyTaskDefinition, options?: StartRunOptions): Promise<Run> {
  return Effect.runPromise(this.startRunEffect(task, options));
}
```

#### Tagged Error Classes

```typescript
export class RunNotFoundError extends Data.TaggedError("RunNotFoundError")<{
  readonly runId: string;
}> {
  get message() {
    return `Run "${this.runId}" not found`;
  }
}
```

#### Client-Side Error Handling

```typescript
try {
  await startRunAction(taskId, params);
  toast({ title: "Run started successfully" });
} catch (error) {
  toast({
    title: "Failed to start run",
    description: error instanceof Error ? error.message : "Unknown error",
    variant: "destructive",
  });
}
```

### Component Patterns

#### Server Components

```typescript
// Async server components for data fetching
export async function RunDetail({ storage, tasks, runId }: RunDetailProps) {
  const run = await getRun(storage, runId);
  // Direct JSX with no client-side state
}
```

#### Client Components

```typescript
"use client";

// Interactive components with hooks and state
export function RunControls({ runId, initialState }: RunControlsProps) {
  const [state, setState] = useState(initialState);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  // Event handlers with server actions
}
```

#### Styling Patterns

```typescript
// Consistent utility class usage with cn() helper
className={cn("w-full max-w-7xl mx-auto p-8 space-y-8", className)}

// Semantic variants using class-variance-authority
const buttonVariants = cva(baseClasses, {
  variants: { variant: { default: "...", destructive: "..." } }
});
```

### Database Patterns

#### Schema Definitions

```typescript
// packages/adapter-{db}/src/schema.ts
export const maintenanceRuns = sqliteTable("maintenance_runs", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  state: text("state", { enum: taskStateEnum }).notNull(),
  // ... other fields
});
```

#### Adapter Implementation

```typescript
export class SqliteAdapter implements StorageAdapter {
  constructor(private db: BetterSQLite3Database) {}

  async createRun(input: CreateRunInput): Promise<Run> {
    const [run] = await this.db
      .insert(maintenanceRuns)
      .values(input)
      .returning();
    return run;
  }
  // ... other methods
}
```

### API Patterns

#### Task Definition Builder

```typescript
const task = defineTask("backfill-user-names")
  .description("Backfill display names")
  .params(z.object({ separator: z.string().default(" ") }))
  .collection(async ({ cursor, params }) => {
    /* ... */
  })
  .process(async ({ item, params, logger }) => {
    /* ... */
  })
  .build();
```

#### Server Actions

```typescript
"use server";

export async function startRunAction(taskId: string, params: unknown) {
  const baseUrl = getBaseUrl();
  const res = await fetch(`${baseUrl}/api/maintenance/tasks/${taskId}/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ params }),
  });
  revalidatePath(`/maintenance/tasks/${taskId}`);
}
```

### Testing Guidelines

#### Test Structure

```typescript
// Use describe/it blocks with clear descriptions
describe("SqliteAdapter", () => {
  describe("createRun", () => {
    it("should create a run with valid input", async () => {
      // Test implementation
    });
  });
});
```

#### Test Configuration

- **Framework:** Vitest with Node environment
- **Timeout:** 60s for integration tests
- **Isolation:** Forks pool with single fork to avoid port conflicts
- **Location:** Tests in `tests/` directory with `*.test.ts` pattern

### Documentation Style

- Comprehensive JSDoc comments
- Section separators with comment banners (`// ============================================================================`)
- Usage examples in documentation
- Clear error messages and validation feedback

### Dependencies & Libraries

- **Runtime:** Bun for build tooling and package management
- **Effect:** Heavy use of Effect.ts for structured concurrency
- **Validation:** StandardSchema
- **Testing:** Vitest for unit and integration tests

### Monorepo Structure

- **Core package:** Main runtime and types (`packages/core/`)
- **Adapter packages:** Database-specific implementations (`packages/adapter-*/`)
- **Next.js package:** UI components and integrations (`packages/nextjs/`)
- **Examples:** Sample applications demonstrating usage (`examples/`)
- **Tests:** Integration test suite with Docker setup (`tests/`)

Remember to run `bun run typecheck` before committing changes and follow the established patterns for consistency across the codebase.
