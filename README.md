# ts-maintenance-tasks

A Bun monorepo for TypeScript maintenance tasks and utilities, optimized for cross-platform backend development.

## Features

- **Bun monorepo** - Fast, unified workspace for multiple packages
- **TypeScript 5.9+** - Strict type checking with ES2020 target for broad compatibility
- **Cross-platform** - Designed for Node.js, Bun, Deno, and other runtimes
- **Workspace management** - Built-in support for managing multiple interdependent packages

## Getting Started

Install dependencies:

```bash
bun install
```

## Available Commands

- `bun run dev` - Run the root index.ts file
- `bun run build` - Build all packages
- `bun run test` - Run tests
- `bun run type-check` - Type check all files
- `bun run lint` - Run linting (type-check)
- `bun run clean` - Clean build artifacts

## Project Structure

```
ts-maintenance-tasks/
├── packages/              # Individual packages
│   └── [package-name]/   # Package workspaces
├── tsconfig.json         # Root TypeScript configuration
├── package.json          # Root package with workspace config
└── index.ts              # Root entry point
```

## Creating a New Package

Create a new package in the `packages` directory:

```bash
mkdir packages/my-package
cd packages/my-package
bun init
```

This project was created using `bun init --monorepo`. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.
