/**
 * Maintenance Tasks
 *
 * Export all task definitions for use with createMaintenanceTasks.
 */

import { archiveOldPostsTask } from "./archive-old-posts";
import { cleanupSpamCommentsTask } from "./cleanup-spam-comments";
import { updatePostViewCountsTask } from "./update-post-view-counts";
import { generatePostExcerptsTask } from "./generate-post-excerpts";
import { cleanupInactiveUsersTask } from "./cleanup-inactive-users";

// Export individual tasks for direct access
export {
  archiveOldPostsTask,
  cleanupSpamCommentsTask,
  updatePostViewCountsTask,
  generatePostExcerptsTask,
  cleanupInactiveUsersTask,
};

// All tasks array for createMaintenanceTasks
export const allTasks = [
  archiveOldPostsTask,
  cleanupSpamCommentsTask,
  updatePostViewCountsTask,
  generatePostExcerptsTask,
  cleanupInactiveUsersTask,
];
