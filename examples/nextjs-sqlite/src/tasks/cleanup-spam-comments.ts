import { defineTask } from "@ts-maintenance-tasks/core";
import { z } from "zod";
import { db } from "../db";
import { comments } from "../db/schema";
import { eq, and, or, gt } from "drizzle-orm";

/**
 * Schema for cleanup spam params
 */
const cleanupSpamSchema = z.object({
  deleteSpam: z.boolean(),
  alsoDeleteUnapproved: z.boolean().optional(),
});

type Comment = {
  id: string;
  content: string;
  isSpam: boolean;
};

/**
 * Delete comments marked as spam (and optionally unapproved comments)
 */
export const cleanupSpamCommentsTask = defineTask("cleanup-spam-comments")
  .description("Delete spam comments from the database")
  .params(cleanupSpamSchema)
  .collection<Comment, string>(async ({ params, cursor, logger }) => {
    const pageSize = 100;

    let spamComments: Comment[];

    if (params.alsoDeleteUnapproved) {
      logger.info("Finding spam AND unapproved comments...");
      // Delete spam OR unapproved
      spamComments = await db
        .select({
          id: comments.id,
          content: comments.content,
          isSpam: comments.isSpam,
        })
        .from(comments)
        .where(
          and(
            or(eq(comments.isSpam, true), eq(comments.isApproved, false)),
            cursor ? gt(comments.id, cursor) : undefined
          )
        )
        .orderBy(comments.id)
        .limit(pageSize)
        .all();
    } else {
      logger.info("Finding spam comments...");
      spamComments = await db
        .select({
          id: comments.id,
          content: comments.content,
          isSpam: comments.isSpam,
        })
        .from(comments)
        .where(
          and(
            eq(comments.isSpam, true),
            cursor ? gt(comments.id, cursor) : undefined
          )
        )
        .orderBy(comments.id)
        .limit(pageSize)
        .all();
    }

    logger.info(`Found ${spamComments.length} comments to delete in this batch`);

    const nextCursor =
      spamComments.length === pageSize
        ? spamComments[spamComments.length - 1]?.id ?? null
        : null;

    return {
      items: spamComments,
      nextCursor,
    };
  })
  .process(async ({ item, params, logger }) => {
    logger.info(
      `Deleting ${item.isSpam ? "spam" : "unapproved"} comment: ${item.id}`
    );
    logger.debug(`Content preview: ${item.content.substring(0, 50)}...`);

    if (!params.deleteSpam) {
      logger.warn("  [SKIPPED] deleteSpam is false, not deleting");
      return;
    }

    await db.delete(comments).where(eq(comments.id, item.id)).run();

    logger.info("  Deleted successfully");
  })
  .build();
