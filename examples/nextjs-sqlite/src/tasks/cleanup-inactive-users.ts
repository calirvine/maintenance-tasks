import { defineTask } from "@ts-maintenance-tasks/core";
import { z } from "zod";
import { db } from "../db";
import { users, posts, comments } from "../db/schema";
import { eq, and, lt, or, sql, gt } from "drizzle-orm";

/**
 * Schema for cleanup inactive users params
 */
const cleanupInactiveUsersSchema = z.object({
  inactiveDays: z.number().min(1, "inactiveDays must be positive"),
  deleteUsers: z.boolean(),
  onlyFlagged: z.boolean().optional(), // Only delete users already marked inactive
});

type User = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
};

/**
 * Clean up inactive user accounts
 * Optionally deletes users who haven't logged in for a specified period
 */
export const cleanupInactiveUsersTask = defineTask("cleanup-inactive-users")
  .description("Delete or flag inactive user accounts")
  .params(cleanupInactiveUsersSchema)
  .collection<User, string>(async ({ params, cursor, logger }) => {
    const cutoffDate = new Date(
      Date.now() - params.inactiveDays * 24 * 60 * 60 * 1000
    );

    logger.info(
      `Finding users inactive since ${cutoffDate.toISOString()}...`
    );

    // Build base query with cursor-based pagination
    const pageSize = 100;

    let inactiveUsers: User[];

    if (params.onlyFlagged) {
      // Only get users already marked as inactive
      const query = db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          isActive: users.isActive,
        })
        .from(users)
        .where(
          and(
            eq(users.isActive, false),
            or(
              lt(users.lastLoginAt, cutoffDate),
              sql`${users.lastLoginAt} IS NULL`
            ),
            cursor ? gt(users.id, cursor) : undefined
          )
        )
        .orderBy(users.id)
        .limit(pageSize);

      inactiveUsers = await query.all();
    } else {
      // Get users who haven't logged in recently
      const query = db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          isActive: users.isActive,
        })
        .from(users)
        .where(
          and(
            or(
              lt(users.lastLoginAt, cutoffDate),
              sql`${users.lastLoginAt} IS NULL`
            ),
            cursor ? gt(users.id, cursor) : undefined
          )
        )
        .orderBy(users.id)
        .limit(pageSize);

      inactiveUsers = await query.all();
    }

    logger.info(`Found ${inactiveUsers.length} inactive users in this batch`);

    const nextCursor =
      inactiveUsers.length === pageSize
        ? inactiveUsers[inactiveUsers.length - 1]?.id ?? null
        : null;

    return {
      items: inactiveUsers,
      nextCursor,
    };
  })
  .process(async ({ item, params, logger }) => {
    logger.info(`Processing user: ${item.name} (${item.email})`);

    // Check if user has content
    const userPosts = await db
      .select({ count: sql<number>`count(*)` })
      .from(posts)
      .where(eq(posts.authorId, item.id))
      .get();

    const userComments = await db
      .select({ count: sql<number>`count(*)` })
      .from(comments)
      .where(eq(comments.authorId, item.id))
      .get();

    const hasContent =
      (userPosts?.count ?? 0) > 0 || (userComments?.count ?? 0) > 0;

    if (hasContent) {
      logger.info(
        `  User has ${userPosts?.count ?? 0} posts and ${
          userComments?.count ?? 0
        } comments`
      );
    }

    if (params.deleteUsers) {
      if (hasContent) {
        logger.warn(
          "  [SKIPPED] User has content, not deleting (would orphan data)"
        );
        // In production, you might want to anonymize instead
      } else {
        logger.info("  Deleting user (no content)...");
        await db.delete(users).where(eq(users.id, item.id)).run();
        logger.info("  Deleted successfully");
      }
    } else {
      // Just flag as inactive
      if (!item.isActive) {
        logger.info("  Already marked inactive");
      } else {
        logger.info("  Marking as inactive...");
        await db
          .update(users)
          .set({
            isActive: false,
            updatedAt: new Date(),
          })
          .where(eq(users.id, item.id))
          .run();
        logger.info("  Marked inactive successfully");
      }
    }
  })
  .build();
