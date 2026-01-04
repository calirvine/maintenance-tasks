import type { TaskDefinition } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTaskDefinition = TaskDefinition<any, any, any>;

// ============================================================================
// Task Registry
// ============================================================================

/**
 * Registry for maintenance tasks
 * Tasks must be explicitly registered before they can be executed
 */
class TaskRegistry {
  private tasks: Map<string, AnyTaskDefinition> = new Map();

  /**
   * Register a task definition
   * @throws Error if a task with the same ID is already registered
   */
  register<TParams, TItem, TCursor>(
    task: TaskDefinition<TParams, TItem, TCursor>
  ): void {
    if (this.tasks.has(task.id)) {
      throw new Error(
        `Task "${task.id}" is already registered. Task IDs must be unique.`
      );
    }
    this.tasks.set(task.id, task as unknown as TaskDefinition);
  }

  /**
   * Register multiple task definitions
   * @throws Error if any task ID is already registered
   */
  registerAll(tasks: AnyTaskDefinition[]): void {
    for (const task of tasks) {
      this.register(task);
    }
  }

  /**
   * Get a task by ID
   * @returns The task definition or undefined if not found
   */
  get(taskId: string): AnyTaskDefinition | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * Get a task by ID, throwing if not found
   * @throws Error if the task is not registered
   */
  getOrThrow(taskId: string): AnyTaskDefinition {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(
        `Task "${taskId}" is not registered. Available tasks: ${
          this.listIds().join(", ") || "(none)"
        }`
      );
    }
    return task;
  }

  /**
   * Check if a task is registered
   */
  has(taskId: string): boolean {
    return this.tasks.has(taskId);
  }

  /**
   * List all registered task IDs
   */
  listIds(): string[] {
    return Array.from(this.tasks.keys());
  }

  /**
   * List all registered tasks
   */
  listAll(): AnyTaskDefinition[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Get summary information for all tasks (useful for UI)
   */
  listSummaries(): Array<{
    id: string;
    description: string;
    preventOverlap: boolean;
    hasFileInput: boolean;
    hasCollection: boolean;
  }> {
    return this.listAll().map((task) => ({
      id: task.id,
      description: task.description,
      preventOverlap: task.preventOverlap,
      hasFileInput: !!task.fileInput,
      hasCollection: task.collection !== null,
    }));
  }

  /**
   * Remove a task from the registry
   * @returns true if the task was removed, false if it wasn't registered
   */
  unregister(taskId: string): boolean {
    return this.tasks.delete(taskId);
  }

  /**
   * Clear all registered tasks
   */
  clear(): void {
    this.tasks.clear();
  }

  /**
   * Get the number of registered tasks
   */
  get size(): number {
    return this.tasks.size;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

/**
 * Global task registry instance
 */
export const taskRegistry = new TaskRegistry();

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Register a task in the global registry
 */
export function registerTask<TParams, TItem, TCursor>(
  task: TaskDefinition<TParams, TItem, TCursor>
): void {
  taskRegistry.register(task);
}

/**
 * Register multiple tasks in the global registry
 */
export function registerTasks(tasks: AnyTaskDefinition[]): void {
  taskRegistry.registerAll(tasks);
}

/**
 * Get a task from the global registry
 */
export function getTask(taskId: string): AnyTaskDefinition | undefined {
  return taskRegistry.get(taskId);
}

/**
 * Get a task from the global registry, throwing if not found
 */
export function getTaskOrThrow(taskId: string): AnyTaskDefinition {
  return taskRegistry.getOrThrow(taskId);
}

// Also export the class for creating isolated registries (useful for testing)
export { TaskRegistry };
