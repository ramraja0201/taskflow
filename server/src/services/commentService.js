const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const { getTaskWithMembership } = require("./taskService");
const { logActivity, emitEvent } = require("./activityService");
const { createNotification } = require("./notificationService");

const commentInclude = {
  author: { select: { id: true, name: true, email: true, avatarUrl: true, jobTitle: true } },
};

async function listComments(taskId, userId) {
  await getTaskWithMembership(taskId, userId);

  return prisma.comment.findMany({
    where: { taskId },
    include: commentInclude,
    orderBy: { createdAt: "asc" },
  });
}

async function createComment(taskId, actor, content) {
  const { task, membership } = await getTaskWithMembership(taskId, actor.id);

  if (task.project?.isArchived) {
    throw new ApiError(400, "Cannot comment on tasks in an archived project.");
  }
  if (membership.role === "VIEWER") {
    throw new ApiError(403, "Viewers cannot post comments.");
  }

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: { taskId, authorId: actor.id, content },
      include: commentInclude,
    });

    await logActivity(
      {
        projectId: task.projectId,
        userId: actor.id,
        taskId,
        action: "COMMENT_ADDED",
        entityType: "Comment",
        entityId: created.id,
        summary: `${actor.name} commented on '${task.title}'`,
      },
      tx
    );

    const recipients = new Set([task.assigneeId, task.createdById].filter(Boolean));
    for (const recipientId of recipients) {
      await createNotification(
        {
          recipientId,
          actorId: actor.id,
          projectId: task.projectId,
          taskId,
          type: "NEW_COMMENT",
          title: "New comment",
          message: `${actor.name} commented on '${task.title}'.`,
        },
        tx
      );
    }

    return created;
  });

  emitEvent(`project:${task.projectId}`, "comment:created", comment);
  return comment;
}

async function updateComment(commentId, actor, content) {
  const existing = await prisma.comment.findUnique({
    where: { id: commentId },
    include: {
      task: {
        select: {
          id: true,
          projectId: true,
          project: { select: { isArchived: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Comment not found.");
  }

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: existing.task.projectId, userId: actor.id },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this project.");
  }
  if (existing.task.project?.isArchived) {
    throw new ApiError(400, "Cannot edit comments in an archived project.");
  }
  if (existing.authorId !== actor.id) {
    throw new ApiError(403, "You can only edit your own comments.");
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content, editedAt: new Date() },
    include: commentInclude,
  });

  emitEvent(`project:${existing.task.projectId}`, "comment:updated", updated);
  return updated;
}

async function deleteComment(commentId, actor) {
  const existing = await prisma.comment.findUnique({
    where: { id: commentId },
    include: {
      task: {
        select: {
          id: true,
          title: true,
          projectId: true,
          project: { select: { isArchived: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Comment not found.");
  }

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId: existing.task.projectId, userId: actor.id },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this project.");
  }
  if (existing.task.project?.isArchived) {
    throw new ApiError(400, "Cannot delete comments in an archived project.");
  }

  const canDelete =
    existing.authorId === actor.id ||
    membership.role === "ADMIN" ||
    membership.role === "PROJECT_MANAGER";

  if (!canDelete) {
    throw new ApiError(403, "You do not have permission to delete this comment.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.comment.delete({ where: { id: commentId } });

    await logActivity(
      {
        projectId: existing.task.projectId,
        userId: actor.id,
        taskId: existing.task.id,
        action: "COMMENT_DELETED",
        entityType: "Comment",
        entityId: commentId,
        summary: `${actor.name} removed a comment on '${existing.task.title}'`,
      },
      tx
    );
  });

  emitEvent(`project:${existing.task.projectId}`, "comment:deleted", {
    id: commentId,
    taskId: existing.taskId,
  });
}

module.exports = {
  listComments,
  createComment,
  updateComment,
  deleteComment,
};
