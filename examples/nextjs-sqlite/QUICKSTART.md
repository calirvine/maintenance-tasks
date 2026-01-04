# Quick Start Guide

Get up and running in 3 minutes!

## Step 1: Install Dependencies

```bash
bun install  # or npm install
```

## Step 2: Setup Database

```bash
# Generate Drizzle schema
bun run db:generate  # or npm run db:generate

# Create database tables
bun run db:push  # or npm run db:push

# Seed with sample data
bun run db:seed  # or npm run db:seed
```

Or use the all-in-one setup:

```bash
bun run setup  # or npm run setup
```

## Step 3: Start Development Server

```bash
bun run dev  # or npm run dev
```

Open [http://localhost:3000](http://localhost:3000) 🎉

> **Note:** If port 3000 is in use, the server will use the next available port.

## What You'll See

### Dashboard (/)
- 5 maintenance tasks ready to run
- Task descriptions and parameters
- Quick actions to start runs

### Try Running a Task

1. Click "Archive Old Posts"
2. Click "Start New Run"
3. Enter parameters:
   ```json
   {
     "daysOld": 1095,
     "dryRun": true
   }
   ```
4. Click "Start Run"
5. Watch real-time progress and logs!

### View Blog Stats (/blog-stats)

See the sample data:
- 5 users (1 inactive)
- 6 posts (published, draft, archived)
- Multiple comments (including spam)
- 6 tags

## Example Tasks to Try

### 1. Clean Up Spam Comments

```json
{
  "deleteSpam": true,
  "alsoDeleteUnapproved": false
}
```

### 2. Update View Counts

```json
{
  "incrementBy": 10,
  "onlyPublished": true
}
```

### 3. Generate Missing Excerpts

No parameters needed - just click "Start Run"!

### 4. Mark Inactive Users

```json
{
  "inactiveDays": 90,
  "deleteUsers": false,
  "onlyFlagged": false
}
```

## Next Steps

- Explore the code in `src/tasks/`
- Modify existing tasks
- Create your own maintenance tasks
- Check out the [full README](./README.md) for more details

## Troubleshooting

### "Cannot find module '@ts-maintenance-tasks/core'"

Make sure you're in a monorepo workspace setup or the packages are properly linked.

### Database is locked

SQLite is in use. Stop all running instances of the app and try again.

### Need to reset?

```bash
# Delete database
rm sqlite.db sqlite.db-shm sqlite.db-wal

# Re-run setup
npm run db:push
npm run db:seed
```

## Learn More

- [Full README](./README.md) - Detailed documentation
- [Task Examples](./src/tasks/) - See how tasks are implemented
- [Database Schema](./src/db/schema.ts) - Understand the data structure

