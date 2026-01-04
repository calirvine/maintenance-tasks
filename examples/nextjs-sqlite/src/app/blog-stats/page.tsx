import { db } from "@/db";
import { users, posts, comments, tags } from "@/db/schema";
import { eq, sql, desc } from "drizzle-orm";
import Link from "next/link";
import { ThemeToggle } from "@ts-maintenance-tasks/nextjs";

export default async function BlogStatsPage() {
  // Fetch statistics
  const totalUsers = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .get();

  const activeUsers = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.isActive, true))
    .get();

  const totalPosts = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .get();

  const publishedPosts = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .where(eq(posts.status, "published"))
    .get();

  const draftPosts = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .where(eq(posts.status, "draft"))
    .get();

  const archivedPosts = await db
    .select({ count: sql<number>`count(*)` })
    .from(posts)
    .where(eq(posts.status, "archived"))
    .get();

  const totalComments = await db
    .select({ count: sql<number>`count(*)` })
    .from(comments)
    .get();

  const spamComments = await db
    .select({ count: sql<number>`count(*)` })
    .from(comments)
    .where(eq(comments.isSpam, true))
    .get();

  const totalTags = await db
    .select({ count: sql<number>`count(*)` })
    .from(tags)
    .get();

  // Top posts by views
  const topPosts = await db
    .select({
      title: posts.title,
      viewCount: posts.viewCount,
      status: posts.status,
    })
    .from(posts)
    .orderBy(desc(posts.viewCount))
    .limit(10)
    .all();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Back to Tasks
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Blog Statistics</h1>
              <p className="text-sm text-muted-foreground">
                Overview of your blog content
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {/* Users Card */}
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">
                Users
              </h3>
            </div>
            <div className="mt-2">
              <div className="text-3xl font-bold">
                {totalUsers?.count ?? 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {activeUsers?.count ?? 0} active
              </p>
            </div>
          </div>

          {/* Posts Card */}
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">
                Posts
              </h3>
            </div>
            <div className="mt-2">
              <div className="text-3xl font-bold">
                {totalPosts?.count ?? 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {publishedPosts?.count ?? 0} published
              </p>
            </div>
          </div>

          {/* Comments Card */}
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">
                Comments
              </h3>
            </div>
            <div className="mt-2">
              <div className="text-3xl font-bold">
                {totalComments?.count ?? 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {spamComments?.count ?? 0} spam
              </p>
            </div>
          </div>

          {/* Tags Card */}
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">
                Tags
              </h3>
            </div>
            <div className="mt-2">
              <div className="text-3xl font-bold">{totalTags?.count ?? 0}</div>
              <p className="text-xs text-muted-foreground mt-1">categories</p>
            </div>
          </div>
        </div>

        {/* Post Status Breakdown */}
        <div className="rounded-lg border bg-card p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">Post Status</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                {publishedPosts?.count ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">Published</p>
            </div>
            <div>
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {draftPosts?.count ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">Drafts</p>
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
                {archivedPosts?.count ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">Archived</p>
            </div>
          </div>
        </div>

        {/* Top Posts */}
        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">Top Posts by Views</h2>
          <div className="space-y-2">
            {topPosts.map((post, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-2 border-b last:border-0"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-muted-foreground w-6">
                    #{idx + 1}
                  </span>
                  <span className="text-sm font-medium">{post.title}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      post.status === "published"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : post.status === "draft"
                        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                        : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
                    }`}
                  >
                    {post.status}
                  </span>
                </div>
                <span className="text-sm text-muted-foreground">
                  {post.viewCount.toLocaleString()} views
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

