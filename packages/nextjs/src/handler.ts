import { NextRequest, NextResponse } from "next/server";
import {
  createHandler,
  type CreateHandlerOptions,
  type HttpRequest,
} from "@ts-maintenance-tasks/core";

// ============================================================================
// Types
// ============================================================================

export interface CreateNextHandlerOptions extends CreateHandlerOptions {
  /**
   * Base path for the maintenance tasks API
   * This should match your route structure
   * @example "/api/maintenance" if your route is at app/api/maintenance/[...path]/route.ts
   */
  basePath?: string;
}

// ============================================================================
// Handler Factory
// ============================================================================

/**
 * Create a Next.js route handler for maintenance tasks
 *
 * @example
 * ```typescript
 * // app/api/maintenance/[...path]/route.ts
 * import { createNextHandler } from "@ts-maintenance-tasks/nextjs";
 * import { taskRegistry } from "@/lib/maintenance/registry";
 * import { storage } from "@/lib/maintenance/storage";
 *
 * const handler = createNextHandler({
 *   storage,
 *   registry: taskRegistry,
 *   basePath: "/api/maintenance",
 * });
 *
 * export const GET = handler;
 * export const POST = handler;
 * ```
 */
export function createNextHandler(options: CreateNextHandlerOptions) {
  const coreHandler = createHandler(options);

  return async (
    request: NextRequest,
    _context: { params: Promise<{ path?: string[] }> }
  ): Promise<NextResponse> => {
    try {
      // Extract path from the URL
      const url = new URL(request.url);
      let path = url.pathname;

      // If basePath is provided, strip it
      if (options.basePath && path.startsWith(options.basePath)) {
        path = path.slice(options.basePath.length) || "/";
      }

      // Parse body for POST/PUT/PATCH requests
      let body: unknown = null;
      if (["POST", "PUT", "PATCH"].includes(request.method)) {
        try {
          body = await request.json();
        } catch {
          // No body or invalid JSON - that's fine
        }
      }

      // Create the HTTP request object
      const httpRequest: HttpRequest = {
        method: request.method,
        path,
        params: {}, // Params are extracted by the core handler from the path
        body,
      };

      // Call the core handler
      const response = await coreHandler(httpRequest);

      // Convert to NextResponse
      return NextResponse.json(response.body, {
        status: response.status,
        headers: response.headers,
      });
    } catch (error) {
      console.error("Maintenance tasks handler error:", error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Internal server error" },
        { status: 500 }
      );
    }
  };
}

/**
 * Create Next.js route handlers (GET and POST) for maintenance tasks
 *
 * @example
 * ```typescript
 * // app/api/maintenance/[...path]/route.ts
 * import { createNextHandlers } from "@ts-maintenance-tasks/nextjs";
 * import { taskRegistry } from "@/lib/maintenance/registry";
 * import { storage } from "@/lib/maintenance/storage";
 *
 * export const { GET, POST } = createNextHandlers({
 *   storage,
 *   registry: taskRegistry,
 *   basePath: "/api/maintenance",
 * });
 * ```
 */
export function createNextHandlers(options: CreateNextHandlerOptions) {
  const handler = createNextHandler(options);
  return {
    GET: handler,
    POST: handler,
  };
}
