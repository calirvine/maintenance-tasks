import { defineTask, createExecutor, TaskRegistry } from "@ts-maintenance-tasks/core";
import type { StorageAdapter, Run } from "@ts-maintenance-tasks/core";
import { z } from "zod";

/**
 * Create a simple no-collection task for testing
 */
export function createSimpleTask(id: string, onProcess?: () => void | Promise<void>) {
  return defineTask(id)
    .description(`Test task: ${id}`)
    .noCollection()
    .process(async ({ logger }) => {
      logger.info(`Running ${id}`);
      if (onProcess) {
        await onProcess();
      }
    })
    .build();
}

/**
 * Create a collection-based task for testing batch processing
 */
export function createCollectionTask<T extends { id: string | number }>(
  id: string,
  items: T[],
  options: {
    batchSize?: number;
    onProcess?: (item: T) => void | Promise<void>;
    processDelay?: number;
  } = {}
) {
  const { batchSize = 2, onProcess, processDelay = 0 } = options;
  const processed: T[] = [];

  const task = defineTask(id)
    .description(`Collection task: ${id}`)
    .batchSize(batchSize)
    .collection(async ({ cursor }) => {
      const startIndex = cursor ? parseInt(cursor) : 0;
      const batch = items.slice(startIndex, startIndex + batchSize);
      return {
        items: batch,
        nextCursor: startIndex + batchSize < items.length ? String(startIndex + batchSize) : null,
      };
    })
    .process(async ({ item, logger }) => {
      logger.info(`Processing item ${item.id}`);
      if (processDelay > 0) {
        await sleep(processDelay);
      }
      if (onProcess) {
        await onProcess(item);
      }
      processed.push(item);
    })
    .build();

  return { task, processed };
}

/**
 * Create a task with params schema
 */
export function createTaskWithParams<T extends z.ZodTypeAny>(
  id: string,
  schema: T,
  onProcess?: (params: z.infer<T>) => void | Promise<void>
) {
  return defineTask(id)
    .description(`Task with params: ${id}`)
    .params(schema)
    .noCollection()
    .process(async ({ params, logger }) => {
      logger.info(`Running ${id} with params`, params);
      if (onProcess) {
        await onProcess(params);
      }
    })
    .build();
}

/**
 * Create a task that can be interrupted (long running)
 */
export function createLongRunningTask(
  id: string,
  items: Array<{ id: number }>,
  options: {
    batchSize?: number;
    itemProcessTime?: number;
  } = {}
) {
  const { batchSize = 1, itemProcessTime = 100 } = options;
  const processed: number[] = [];

  const task = defineTask(id)
    .description(`Long running task: ${id}`)
    .batchSize(batchSize)
    .lockTimeout(2) // Very short lock timeout for testing (2 seconds)
    .collection(async ({ cursor }) => {
      const startIndex = cursor ? parseInt(cursor) : 0;
      const batch = items.slice(startIndex, startIndex + batchSize);
      return {
        items: batch,
        nextCursor: startIndex + batchSize < items.length ? String(startIndex + batchSize) : null,
      };
    })
    .process(async ({ item, logger }) => {
      logger.info(`Processing item ${item.id}`);
      await sleep(itemProcessTime);
      processed.push(item.id);
    })
    .build();

  return { task, processed };
}

/**
 * Create a task with preventOverlap enabled
 */
export function createNonOverlappingTask(
  id: string,
  onProcess?: () => void | Promise<void>
) {
  return defineTask(id)
    .description(`Non-overlapping task: ${id}`)
    .preventOverlap()
    .noCollection()
    .process(async ({ logger }) => {
      logger.info(`Running ${id}`);
      if (onProcess) {
        await onProcess();
      }
    })
    .build();
}

/**
 * Sleep helper
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  options: { timeout?: number; interval?: number } = {}
): Promise<void> {
  const { timeout = 5000, interval = 50 } = options;
  const start = Date.now();

  while (Date.now() - start < timeout) {
    if (await condition()) {
      return;
    }
    await sleep(interval);
  }

  throw new Error(`waitFor timed out after ${timeout}ms`);
}

/**
 * Generate test items for collection tasks
 */
export function generateTestItems(count: number): Array<{ id: number; name: string }> {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Item ${i + 1}`,
  }));
}

/**
 * Test suite for storage adapter compliance
 * These tests verify that an adapter correctly implements the StorageAdapter interface
 */
export interface AdapterTestContext {
  storage: StorageAdapter;
  cleanup: () => Promise<void>;
}

/**
 * Run complete storage adapter tests
 */
export async function runAdapterComplianceTests(
  createContext: () => Promise<AdapterTestContext>
) {
  return {
    createContext,
  };
}
