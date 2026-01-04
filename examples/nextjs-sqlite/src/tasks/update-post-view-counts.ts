import { defineTask } from "@ts-maintenance-tasks/core";
import { z } from "zod";
import { db } from "../db";
import { posts } from "../db/schema";
import { eq, and, gt } from "drizzle-orm";

/**
 * Schema for update view counts params
 */
const updateViewCountsSchema = z.object({
  incrementBy: z.number().min(0),
  onlyPublished: z.boolean().optional(),
});

type PostForUpdate = {
  id: string;
  title: string;
  viewCount: number;
};

/**
 * Simulate updating view counts for posts
 * (In a real app, this would aggregate from an analytics service)
 */
export const updatePostViewCountsTask = defineTask("update-post-view-counts")
  .description("Update view counts for posts (simulated batch operation)")
  .params(updateViewCountsSchema)
  .collection<PostForUpdate, string>(async ({ params, cursor, logger }) => {
    logger.info("Fetching posts to update view counts...");

    const pageSize = 100;

    let query = db
      .select({
        id: posts.id,
        title: posts.title,
        viewCount: posts.viewCount,
      })
      .from(posts);

    const conditions = [cursor ? gt(posts.id, cursor) : undefined];

    if (params.onlyPublished) {
      conditions.push(eq(posts.status, "published"));
    }

    const filteredPosts = await query
      .where(and(...conditions.filter(Boolean)))
      .orderBy(posts.id)
      .limit(pageSize)
      .all();

    logger.info(
      `Found ${filteredPosts.length} posts (${
        params.onlyPublished ? "published only" : "all statuses"
      }) in this batch`
    );

    const nextCursor =
      filteredPosts.length === pageSize
        ? filteredPosts[filteredPosts.length - 1]?.id ?? null
        : null;

    return {
      items: filteredPosts,
      nextCursor,
    };
  })
  .process(async ({ item, params, logger }) => {
    // Simulate random additional views (in reality this would come from analytics)

    const newViewCount = item.viewCount + params.incrementBy;

    logger.info(
      `Updating "${item.title}": ${item.viewCount} -> ${newViewCount} views (+${params.incrementBy})`
    );

    await db
      .update(posts)
      .set({
        viewCount: newViewCount,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, item.id))
      .run();

    logger.info("  Updated successfully");
  })
  .build();
