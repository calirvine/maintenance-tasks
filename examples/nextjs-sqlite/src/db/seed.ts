import { db, sqliteConnection } from "./index";
import { users, posts, comments, tags, postTags } from "./schema";

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

console.log("🌱 Seeding database...");

const now = new Date();

// Clear existing data (in correct order due to foreign keys)
console.log("Clearing existing data...");
db.delete(postTags).run();
db.delete(comments).run();
db.delete(posts).run();
db.delete(tags).run();
db.delete(users).run();

// Seed Users
console.log("Creating users...");
const userIds = [
  db
    .insert(users)
    .values({
      id: generateId(),
      email: "alice@example.com",
      name: "Alice Johnson",
      bio: "Full-stack developer and tech blogger. Love writing about web development and DevOps.",
      avatarUrl: "https://i.pravatar.cc/150?img=1",
      isActive: true,
      lastLoginAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      createdAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000), // 6 months ago
      updatedAt: now,
    })
    .returning({ id: users.id })
    .get().id,

  db
    .insert(users)
    .values({
      id: generateId(),
      email: "bob@example.com",
      name: "Bob Smith",
      bio: "Backend engineer specializing in database optimization and API design.",
      avatarUrl: "https://i.pravatar.cc/150?img=2",
      isActive: true,
      lastLoginAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      createdAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year ago
      updatedAt: now,
    })
    .returning({ id: users.id })
    .get().id,

  db
    .insert(users)
    .values({
      id: generateId(),
      email: "carol@example.com",
      name: "Carol Davis",
      bio: "Frontend architect with a passion for UX and accessibility.",
      avatarUrl: "https://i.pravatar.cc/150?img=3",
      isActive: true,
      lastLoginAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 3 months ago
      updatedAt: now,
    })
    .returning({ id: users.id })
    .get().id,

  db
    .insert(users)
    .values({
      id: generateId(),
      email: "dave@example.com",
      name: "Dave Wilson",
      bio: "DevOps engineer. Docker, Kubernetes, and automation enthusiast.",
      avatarUrl: "https://i.pravatar.cc/150?img=4",
      isActive: false, // Inactive user
      lastLoginAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 3 months ago
      createdAt: new Date(Date.now() - 730 * 24 * 60 * 60 * 1000), // 2 years ago
      updatedAt: now,
    })
    .returning({ id: users.id })
    .get().id,

  db
    .insert(users)
    .values({
      id: generateId(),
      email: "eve@example.com",
      name: "Eve Martinez",
      bio: "Data scientist exploring the intersection of ML and web development.",
      avatarUrl: "https://i.pravatar.cc/150?img=5",
      isActive: true,
      lastLoginAt: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
      createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000), // 1.5 months ago
      updatedAt: now,
    })
    .returning({ id: users.id })
    .get().id,
];

// Seed Tags
console.log("Creating tags...");
const tagIds = [
  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "JavaScript",
      slug: "javascript",
      description: "Articles about JavaScript programming",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,

  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "TypeScript",
      slug: "typescript",
      description: "TypeScript tutorials and best practices",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,

  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "React",
      slug: "react",
      description: "React framework and ecosystem",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,

  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "Database",
      slug: "database",
      description: "Database design and optimization",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,

  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "DevOps",
      slug: "devops",
      description: "Deployment, CI/CD, and infrastructure",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,

  db
    .insert(tags)
    .values({
      id: generateId(),
      name: "Performance",
      slug: "performance",
      description: "Optimization and performance tuning",
      createdAt: now,
    })
    .returning({ id: tags.id })
    .get().id,
];

// Seed Posts
console.log("Creating posts...");
const postIds = [
  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[0],
      title: "Getting Started with Next.js 15",
      slug: "getting-started-nextjs-15",
      content: `Next.js 15 brings exciting new features including improved server components, better caching strategies, and enhanced developer experience. In this comprehensive guide, we'll explore all the new features and how to migrate your existing applications.

## What's New in Next.js 15

The latest version introduces several groundbreaking features:

1. **Improved Server Components**: Better streaming and suspense boundaries
2. **Enhanced Caching**: More granular control over cache invalidation
3. **Turbopack Stable**: The new bundler is now production-ready

## Getting Started

First, create a new Next.js project:

\`\`\`bash
npx create-next-app@latest my-app
cd my-app
npm run dev
\`\`\`

## Server Components by Default

All components are now server components by default, which means better performance out of the box...`,
      excerpt:
        "Explore the new features in Next.js 15 and learn how to build modern web applications with improved performance and developer experience.",
      status: "published",
      viewCount: 1250,
      publishedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), // 2 weeks ago
      createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,

  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[1],
      title: "Database Optimization Techniques for High-Traffic Applications",
      slug: "database-optimization-high-traffic",
      content: `When your application starts handling millions of requests per day, database performance becomes critical. Here are the techniques I've used to optimize databases at scale.

## Indexing Strategy

Proper indexing can make or break your database performance:

- Use compound indexes for common query patterns
- Avoid over-indexing (every index slows down writes)
- Monitor query execution plans regularly

## Connection Pooling

Don't create new connections for every request:

\`\`\`typescript
const pool = new Pool({
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
\`\`\`

## Query Optimization

1. Use EXPLAIN ANALYZE to understand query performance
2. Avoid N+1 queries with proper JOINs or batching
3. Consider denormalization for read-heavy workloads...`,
      excerpt:
        "Learn essential database optimization techniques to handle high-traffic applications with millions of daily requests.",
      status: "published",
      viewCount: 3420,
      publishedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 1 month ago
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,

  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[2],
      title: "Building Accessible React Components",
      slug: "accessible-react-components",
      content: `Accessibility shouldn't be an afterthought. Let's build React components that everyone can use, regardless of their abilities or the devices they use.

## Why Accessibility Matters

- 15% of the world's population has some form of disability
- Good accessibility improves SEO
- It's often required by law (ADA, WCAG)

## Semantic HTML

Always start with semantic HTML elements:

\`\`\`tsx
// Good
<button onClick={handleClick}>Submit</button>

// Bad
<div onClick={handleClick}>Submit</div>
\`\`\`

## ARIA Attributes

Use ARIA attributes when semantic HTML isn't enough:

\`\`\`tsx
<button 
  aria-label="Close dialog"
  aria-pressed={isPressed}
  onClick={handleClose}
>
  ×
</button>
\`\`\`...`,
      excerpt:
        "A comprehensive guide to building accessible React components that work for everyone.",
      status: "published",
      viewCount: 890,
      publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,

  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[0],
      title: "TypeScript Advanced Types and Patterns",
      slug: "typescript-advanced-types",
      content: `TypeScript's type system is incredibly powerful. Let's explore advanced patterns that will make your code more type-safe and maintainable.

## Conditional Types

Conditional types allow you to create types that depend on other types:

\`\`\`typescript
type IsString<T> = T extends string ? true : false;
type Result = IsString<"hello">; // true
\`\`\`

## Mapped Types

Transform existing types into new ones:

\`\`\`typescript
type Readonly<T> = {
  readonly [P in keyof T]: T[P];
};
\`\`\`

## Template Literal Types

Create string types from other string types:

\`\`\`typescript
type EventName = "click" | "focus" | "blur";
type HandlerName = \`on\${Capitalize<EventName>}\`;
// "onClick" | "onFocus" | "onBlur"
\`\`\`...`,
      excerpt:
        "Deep dive into TypeScript's advanced type system with practical examples and patterns.",
      status: "draft", // Draft post
      viewCount: 0,
      publishedAt: null,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,

  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[4],
      title: "Machine Learning in the Browser with TensorFlow",
      slug: "ml-browser-tensorflowjs",
      content: `Running machine learning models directly in the browser opens up exciting possibilities. Let's explore TensorFlow.js and build a simple image classifier.

## Why Browser-Based ML?

- Privacy: Data never leaves the user's device
- Latency: No server round-trips
- Offline: Works without internet connection
- Cost: Reduced server infrastructure

## Getting Started

Install TensorFlow.js:

\`\`\`bash
npm install @tensorflow/tfjs
\`\`\`

## Loading a Pre-trained Model

\`\`\`javascript
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';

const model = await mobilenet.load();
const predictions = await model.classify(imageElement);
\`\`\`...`,
      excerpt:
        "Learn how to run machine learning models directly in the browser using TensorFlow.js.",
      status: "published",
      viewCount: 2150,
      publishedAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000), // 3 weeks ago
      createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,

  db
    .insert(posts)
    .values({
      id: generateId(),
      authorId: userIds[1],
      title: "Old Post About jQuery",
      slug: "old-jquery-tutorial",
      content: `This is an old post from 2015 about jQuery. It's mostly outdated now...`,
      excerpt: "An outdated tutorial about jQuery.",
      status: "archived", // Archived old content
      viewCount: 5420,
      publishedAt: new Date(Date.now() - 365 * 3 * 24 * 60 * 60 * 1000), // 3 years ago
      createdAt: new Date(Date.now() - 365 * 3 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: posts.id })
    .get().id,
];

// Seed Post Tags
console.log("Creating post-tag relationships...");
db.insert(postTags)
  .values([
    { postId: postIds[0], tagId: tagIds[0], createdAt: now }, // Next.js -> JavaScript
    { postId: postIds[0], tagId: tagIds[1], createdAt: now }, // Next.js -> TypeScript
    { postId: postIds[0], tagId: tagIds[2], createdAt: now }, // Next.js -> React
    { postId: postIds[1], tagId: tagIds[3], createdAt: now }, // Database -> Database
    { postId: postIds[1], tagId: tagIds[5], createdAt: now }, // Database -> Performance
    { postId: postIds[2], tagId: tagIds[2], createdAt: now }, // Accessible -> React
    { postId: postIds[3], tagId: tagIds[1], createdAt: now }, // TypeScript -> TypeScript
    { postId: postIds[4], tagId: tagIds[0], createdAt: now }, // ML -> JavaScript
    { postId: postIds[5], tagId: tagIds[0], createdAt: now }, // jQuery -> JavaScript
  ])
  .run();

// Seed Comments
console.log("Creating comments...");
const commentIds = [
  db
    .insert(comments)
    .values({
      id: generateId(),
      postId: postIds[0],
      authorId: userIds[1],
      parentId: null,
      content:
        "Great article! I've been waiting for Next.js 15 to stabilize before migrating. This guide is exactly what I needed.",
      isSpam: false,
      isApproved: true,
      createdAt: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: comments.id })
    .get().id,

  db
    .insert(comments)
    .values({
      id: generateId(),
      postId: postIds[0],
      authorId: userIds[2],
      parentId: null,
      content:
        "One question - how does the new caching system compare to Next.js 14? I had some issues with stale data.",
      isSpam: false,
      isApproved: true,
      createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      updatedAt: now,
    })
    .returning({ id: comments.id })
    .get().id,
];

// Reply to comment
db.insert(comments)
  .values({
    id: generateId(),
    postId: postIds[0],
    authorId: userIds[0], // Alice replying
    parentId: commentIds[1],
    content:
      "Good question! The new caching is more granular. You can now use revalidateTag() for surgical cache invalidation instead of revalidating entire routes.",
    isSpam: false,
    isApproved: true,
    createdAt: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000),
    updatedAt: now,
  })
  .run();

// More comments on database post
db.insert(comments)
  .values({
    id: generateId(),
    postId: postIds[1],
    authorId: userIds[4],
    parentId: null,
    content:
      "Excellent tips! We implemented connection pooling last month and saw a 40% reduction in response times.",
    isSpam: false,
    isApproved: true,
    createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
    updatedAt: now,
  })
  .run();

// Spam comment
db.insert(comments)
  .values({
    id: generateId(),
    postId: postIds[1],
    authorId: userIds[3],
    parentId: null,
    content:
      "BUY CHEAP VIAGRA!!! Visit our website for amazing deals!!! 🔥🔥🔥",
    isSpam: true, // Flagged as spam
    isApproved: false,
    createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    updatedAt: now,
  })
  .run();

// Comment on accessibility post
db.insert(comments)
  .values({
    id: generateId(),
    postId: postIds[2],
    authorId: userIds[1],
    parentId: null,
    content:
      "This is so important! I wish more developers prioritized accessibility from the start.",
    isSpam: false,
    isApproved: true,
    createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    updatedAt: now,
  })
  .run();

// Pending approval comment
db.insert(comments)
  .values({
    id: generateId(),
    postId: postIds[2],
    authorId: userIds[3],
    parentId: null,
    content: "Hmm, not sure I agree with all these points...",
    isSpam: false,
    isApproved: false, // Pending moderation
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    updatedAt: now,
  })
  .run();

console.log("✅ Database seeded successfully!");
console.log(`
Created:
- ${userIds.length} users
- ${postIds.length} posts
- ${tagIds.length} tags
- Multiple comments (including spam examples)
`);

sqliteConnection.close();
