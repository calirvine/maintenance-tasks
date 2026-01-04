import { defineTask } from "@ts-maintenance-tasks/core";
import { db } from "../db";
import { posts } from "../db/schema";
import { eq, isNull, and, gt } from "drizzle-orm";

type PostWithContent = {
  id: string;
  title: string;
  content: string;
};

/**
 * Generate excerpts for posts that don't have one
 * (Takes first 200 characters of content)
 */
export const generatePostExcerptsTask = defineTask("generate-post-excerpts")
  .description("Auto-generate excerpts for posts missing them")
  .collection<PostWithContent, string>(async ({ cursor, logger }) => {
    logger.info("Finding posts without excerpts...");

    const pageSize = 100;

    const postsWithoutExcerpts = await db
      .select({
        id: posts.id,
        title: posts.title,
        content: posts.content,
      })
      .from(posts)
      .where(
        and(isNull(posts.excerpt), cursor ? gt(posts.id, cursor) : undefined)
      )
      .orderBy(posts.id)
      .limit(pageSize)
      .all();

    logger.info(
      `Found ${postsWithoutExcerpts.length} posts without excerpts in this batch`
    );

    const nextCursor =
      postsWithoutExcerpts.length === pageSize
        ? postsWithoutExcerpts[postsWithoutExcerpts.length - 1]?.id ?? null
        : null;

    return {
      items: postsWithoutExcerpts,
      nextCursor,
    };
  })
  .process(async ({ item, logger }) => {
    logger.info(`Generating excerpt for: "${item.title}"`);

    // Simple excerpt generation: take first 200 chars, strip markdown/code
    let excerpt = item.content
      .replace(/```[\s\S]*?```/g, "") // Remove code blocks
      .replace(/#{1,6}\s/g, "") // Remove headers
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // Remove links but keep text
      .replace(/\n+/g, " ") // Replace newlines with spaces
      .trim()
      .substring(0, 200);

    // Add ellipsis if truncated
    if (excerpt.length === 200) {
      excerpt = excerpt.substring(0, excerpt.lastIndexOf(" ")) + "...";
    }

    logger.debug(`Excerpt: "${excerpt}"`);

    await db
      .update(posts)
      .set({
        excerpt,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, item.id))
      .run();

    logger.info("  Excerpt generated successfully");
  })
  .build();
