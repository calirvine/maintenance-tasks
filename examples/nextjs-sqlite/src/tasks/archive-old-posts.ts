import { defineTask } from "@ts-maintenance-tasks/core";
import { z } from "zod";
import { db } from "../db";
import { posts } from "../db/schema";
import { eq, and, lt, gt } from "drizzle-orm";

/**
 * Schema for archive old posts params
 */
const archiveOldPostsSchema = z.object({
  daysOld: z.number().min(1, "daysOld must be a positive number"),
  dryRun: z.boolean().optional(),
});

type Post = {
  id: string;
  title: string;
};

/**
 * Archive posts that are older than a specified number of days
 * and haven't been updated recently.
 */
export const archiveOldPostsTask = defineTask("archive-old-posts")
  .description(
    "Archive published posts that are older than a specified number of days"
  )
  .params(archiveOldPostsSchema)
  .collection<Post, string>(async ({ params, cursor, logger }) => {
    const cutoffDate = new Date(
      Date.now() - params.daysOld * 24 * 60 * 60 * 1000
    );

    logger.info(
      `Finding posts published before ${cutoffDate.toISOString()}...`
    );

    const pageSize = 100;

    const oldPosts = await db
      .select({
        id: posts.id,
        title: posts.title,
      })
      .from(posts)
      .where(
        and(
          eq(posts.status, "published"),
          lt(posts.publishedAt, cutoffDate),
          lt(posts.updatedAt, cutoffDate),
          cursor ? gt(posts.id, cursor) : undefined
        )
      )
      .orderBy(posts.id)
      .limit(pageSize)
      .all();

    logger.info(`Found ${oldPosts.length} posts to archive in this batch`);

    const nextCursor =
      oldPosts.length === pageSize
        ? oldPosts[oldPosts.length - 1]?.id ?? null
        : null;

    return {
      items: oldPosts,
      nextCursor,
    };
  })
  .process(async ({ item, params, logger }) => {
    logger.info(`Archiving post: "${item.title}" (${item.id})`);

    if (params.dryRun) {
      logger.info("  [DRY RUN] Would archive this post");
      return;
    }

    await db
      .update(posts)
      .set({
        status: "archived",
        updatedAt: new Date(),
      })
      .where(eq(posts.id, item.id))
      .run();

    logger.info("  Archived successfully");
  })
  .build();
