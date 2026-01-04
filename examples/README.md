# Examples

This directory contains example projects demonstrating how to use `@ts-maintenance-tasks` in different scenarios.

## Available Examples

### [Next.js + SQLite](./nextjs-sqlite)

A complete Next.js application with SQLite database showcasing:

- **Framework**: Next.js 15 with App Router
- **Database**: SQLite with Drizzle ORM
- **Adapter**: `@ts-maintenance-tasks/adapter-drizzle-sqlite`
- **UI**: Beautiful dashboard using `@ts-maintenance-tasks/nextjs` components
- **Domain**: Blog/CMS with realistic data structure
- **Tasks**: 5 maintenance tasks (archive posts, clean spam, update views, etc.)

**Perfect for:**
- Learning the basics
- Small to medium projects
- Single-server deployments
- Development and prototyping

[→ View Example](./nextjs-sqlite)

---

## Coming Soon

### Next.js + PostgreSQL

Enterprise-grade example with PostgreSQL database (coming soon).

### Next.js + MySQL

Example using MySQL with the Drizzle MySQL adapter (coming soon).

### Express.js API

Example showing how to integrate with Express.js backend (coming soon).

---

## Running Examples

Each example includes its own README with setup instructions. Generally:

```bash
cd examples/[example-name]
npm install
npm run db:setup  # or db:push + db:seed
npm run dev
```

## Contributing

Have an example to share? PRs welcome!

Ideas for new examples:
- E-commerce order processing
- Data migration tasks
- Report generation
- Backup automation
- Content moderation
- Analytics aggregation

