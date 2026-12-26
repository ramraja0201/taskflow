const prisma = require("../config/db");

// Optional Socket.IO emitter hook (registered in Phase 6)
let realtimeEmitter = null;

function setRealtimeEmitter(emitter) {
  realtimeEmitter = emitter;
}

function emitEvent(room, event, payload) {
  if (realtimeEmitter) {
    realtimeEmitter(room, event, payload);
  }
}

async function logActivity({ projectId, userId, taskId = null, action, entityType, entityId, summary }, tx = prisma) {
  return tx.activityLog.create({
    data: {
      projectId,
      userId,
      taskId,
      action,
      entityType,
      entityId,
      summary: summary.slice(0, 300),
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });
}

async function getProjectActivity(projectId, { page = 1, limit = 25 } = {}) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where: { projectId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.activityLog.count({ where: { projectId } }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

module.exports = {
  setRealtimeEmitter,
  emitEvent,
  logActivity,
  getProjectActivity,
};
