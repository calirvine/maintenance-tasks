import type { StandardSchemaV1 } from "@standard-schema/spec";
import type {
  TaskDefinition,
  CollectionFn,
  ProcessFn,
  ProcessItemFn,
  ThrottleConfig,
} from "./types";

// ============================================================================
// Builder Types
// ============================================================================

/**
 * Infer the output type from a Standard Schema
 */
type InferSchemaOutput<T> = T extends StandardSchemaV1<infer O> ? O : never;

// ============================================================================
// Builder Implementation
// ============================================================================

/**
 * Builder class for defining maintenance tasks with full type inference
 */
class TaskBuilder<
  TParams = undefined,
  TItem = undefined,
  TCursor = string,
  THasCollection extends boolean = false
> {
  private _id: string;
  private _description: string = "";
  private _paramsSchema?: StandardSchemaV1;
  private _batchSize: number = 100;
  private _lockTimeout: number = 300; // 5 minutes default
  private _preventOverlap: boolean = false;
  private _throttle?: ThrottleConfig;
  private _fileInput?: { accept: string };
  private _collection: CollectionFn<unknown, unknown, unknown> | null = null;
  private _process?: ProcessFn<unknown> | ProcessItemFn<unknown, unknown>;

  constructor(id: string) {
    this._id = id;
  }

  /**
   * Set the task description
   */
  description(
    desc: string
  ): TaskBuilder<TParams, TItem, TCursor, THasCollection> {
    this._description = desc;
    return this;
  }

  /**
   * Set the params schema using Standard Schema
   */
  params<TSchema extends StandardSchemaV1>(
    schema: TSchema
  ): TaskBuilder<InferSchemaOutput<TSchema>, TItem, TCursor, THasCollection> {
    this._paramsSchema = schema;
    return this as unknown as TaskBuilder<
      InferSchemaOutput<TSchema>,
      TItem,
      TCursor,
      THasCollection
    >;
  }

  /**
   * Set the batch size for collection processing
   */
  batchSize(size: number): this {
    this._batchSize = size;
    return this;
  }

  /**
   * Set the lock timeout in seconds
   */
  lockTimeout(seconds: number): this {
    this._lockTimeout = seconds;
    return this;
  }

  /**
   * Prevent overlapping runs of this task
   */
  preventOverlap(): this {
    this._preventOverlap = true;
    return this;
  }

  /**
   * Configure throttling
   */
  throttle(config: ThrottleConfig): this {
    this._throttle = config;
    return this;
  }

  /**
   * Stub for file input support (implementation deferred)
   */
  fileInput(config: { accept: string }): this {
    this._fileInput = config;
    return this;
  }

  /**
   * Define the collection function for batch processing
   */
  collection<TNewItem, TNewCursor = string>(
    fn: CollectionFn<
      TParams extends undefined ? Record<string, never> : TParams,
      TNewItem,
      TNewCursor
    >
  ): TaskBuilder<TParams, TNewItem, TNewCursor, true> {
    this._collection = fn as CollectionFn<unknown, unknown, unknown>;
    return this as unknown as TaskBuilder<TParams, TNewItem, TNewCursor, true>;
  }

  /**
   * Mark this task as having no collection (single execution)
   */
  noCollection(): TaskBuilder<TParams, undefined, string, false> {
    this._collection = null;
    return this as unknown as TaskBuilder<TParams, undefined, string, false>;
  }

  /**
   * Define the process function
   * - For collection-based tasks: receives each item
   * - For no-collection tasks: runs once
   */
  process(
    fn: THasCollection extends true
      ? ProcessItemFn<
          TParams extends undefined ? Record<string, never> : TParams,
          TItem
        >
      : ProcessFn<TParams extends undefined ? Record<string, never> : TParams>
  ): this {
    this._process = fn as ProcessFn<unknown> | ProcessItemFn<unknown, unknown>;
    return this;
  }

  /**
   * Build the final task definition
   */
  build(): TaskDefinition<
    TParams extends undefined ? Record<string, never> : TParams,
    TItem,
    TCursor
  > {
    if (!this._description) {
      throw new Error(`Task "${this._id}" must have a description`);
    }

    if (!this._process) {
      throw new Error(`Task "${this._id}" must have a process function`);
    }

    type FinalParams = TParams extends undefined
      ? Record<string, never>
      : TParams;

    return {
      id: this._id,
      description: this._description,
      paramsSchema: this._paramsSchema as
        | StandardSchemaV1<FinalParams>
        | undefined,
      batchSize: this._batchSize,
      lockTimeout: this._lockTimeout,
      preventOverlap: this._preventOverlap,
      throttle: this._throttle,
      fileInput: this._fileInput,
      collection: this._collection as CollectionFn<
        FinalParams,
        TItem,
        TCursor
      > | null,
      process: this._process as TItem extends never
        ? ProcessFn<FinalParams>
        : ProcessItemFn<FinalParams, TItem>,
    };
  }
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Define a new maintenance task using the builder pattern
 *
 * @example
 * ```typescript
 * const backfillTask = defineTask('backfill-user-names')
 *   .description('Backfill display names for users')
 *   .params(z.object({ separator: z.string().default(' ') }))
 *   .collection(async ({ cursor, params }) => {
 *     const users = await db.users.where('id', '>', cursor ?? 0).limit(100);
 *     return { items: users, nextCursor: users.at(-1)?.id ?? null };
 *   })
 *   .process(async ({ item, params, logger }) => {
 *     await db.users.update(item.id, { displayName: item.firstName + params.separator + item.lastName });
 *     logger.info('Updated user', { userId: item.id });
 *   })
 *   .build();
 * ```
 */
export function defineTask(
  id: string
): TaskBuilder<undefined, undefined, string, false> {
  return new TaskBuilder(id);
}
