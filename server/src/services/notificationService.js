const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const { emitEvent } = require("./activityService");

async function createNotification(
  { recipientId, actorId = null, projectId = null, taskId = null, type, title, message },
  tx = prisma
) {
  // Never send a notification to the user who performed the action
  if (!recipientId || (actorId && recipientId === actorId)) {
    return null;
  }

  const notification = await tx.notification.create({
    data: {
      recipientId,
      actorId,
      projectId,
      taskId,
      type,
      title: title.slice(0, 150),
      message: message.slice(0, 500),
    },
    include: {
      actor: { select: { id: true, name: true, avatarUrl: true } },
      project: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
    },
  });

  // Push real-time notification when Socket.IO is attached (Phase 6)
  emitEvent(`user:${recipientId}`, "notification:new", notification);

  return notification;
}

async function listNotifications(userId, { unreadOnly = false, page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;
  const where = {
    recipientId: userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: {
        actor: { select: { id: true, name: true, avatarUrl: true } },
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
  ]);

  return {
    items,
    unreadCount,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function markAsRead(userId, notificationId) {
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new ApiError(404, "Notification not found.");
  }
  if (existing.recipientId !== userId) {
    throw new ApiError(403, "You do not have permission to update this notification.");
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

async function markAllAsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { recipientId: userId, isRead: false },
    data: { isRead: true },
  });
  return { updatedCount: result.count };
}

async function deleteNotification(userId, notificationId) {
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new ApiError(404, "Notification not found.");
  }
  if (existing.recipientId !== userId) {
    throw new ApiError(403, "You do not have permission to delete this notification.");
  }

  await prisma.notification.delete({ where: { id: notificationId } });
}

module.exports = {
  createNotification,
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
