const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const { logActivity, emitEvent } = require("./activityService");
const { createNotification } = require("./notificationService");

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
  createdBy: { select: { id: true, name: true, email: true, avatarUrl: true } },
  project: { select: { id: true, name: true, status: true, isArchived: true } },
  _count: { select: { comments: true } },
};

const PRIORITY_RANK = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 };

const STATUS_LABELS = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  COMPLETED: "Completed",
};

function buildOrderBy(sort) {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }];
    case "dueDate_asc":
      return [{ dueDate: "asc" }, { createdAt: "desc" }];
    case "dueDate_desc":
      return [{ dueDate: "desc" }, { createdAt: "desc" }];
    case "position":
      return [{ position: "asc" }, { createdAt: "asc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }];
  }
}

async function getTaskWithMembership(taskId, userId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: taskInclude,
  });

  if (!task) {
    throw new ApiError(404, "Task not found.");
  }

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: task.projectId, userId } },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this task.");
  }

  return { task, membership };
}

function assertCanModifyTask(task, membership, userId) {
  if (membership.role === "ADMIN" || membership.role === "PROJECT_MANAGER") {
    return;
  }
  if (
    membership.role === "DEVELOPER" &&
    (task.assigneeId === userId || task.createdById === userId)
  ) {
    return;
  }
  throw new ApiError(403, "You do not have permission to modify this task.");
}

function assertProjectWritable(project) {
  if (project?.isArchived) {
    throw new ApiError(400, "Cannot modify tasks in an archived project. Restore it first.");
  }
}

function buildTaskWhere(baseWhere, { search, status, priority, assigneeId, dueBefore, dueAfter, overdue }) {
  const conditions = [baseWhere];

  if (status) conditions.push({ status });
  if (priority) conditions.push({ priority });
  if (assigneeId) conditions.push({ assigneeId });
  if (overdue) {
    conditions.push({ status: { not: "COMPLETED" }, dueDate: { lt: new Date() } });
  }
  if (dueBefore || dueAfter) {
    conditions.push({
      dueDate: {
        ...(dueAfter ? { gte: dueAfter } : {}),
        ...(dueBefore ? { lte: dueBefore } : {}),
      },
    });
  }
  if (search) {
    conditions.push({
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  return conditions.length === 1 ? conditions[0] : { AND: conditions };
}

async function listProjectTasks(projectId, filters) {
  const { sort, page, limit } = filters;
  const skip = (page - 1) * limit;
  const where = buildTaskWhere({ projectId }, filters);

  if (sort === "priority_desc") {
    const allItems = await prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    allItems.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    const total = allItems.length;
    return {
      items: allItems.slice(skip, skip + limit),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: buildOrderBy(sort),
      skip,
      take: limit,
    }),
    prisma.task.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function listMyTasks(userId, filters) {
  const { sort, page, limit } = filters;
  const skip = (page - 1) * limit;
  const where = buildTaskWhere({ assigneeId: userId, project: { isArchived: false } }, filters);

  if (sort === "priority_desc") {
    const allItems = await prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    allItems.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    const total = allItems.length;
    return {
      items: allItems.slice(skip, skip + limit),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: buildOrderBy(sort),
      skip,
      take: limit,
    }),
    prisma.task.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function createTask(projectId, actor, data) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, isArchived: true },
  });
  if (!project) {
    throw new ApiError(404, "Project not found.");
  }
  assertProjectWritable(project);

  if (data.assigneeId) {
    const assigneeMember = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: data.assigneeId } },
    });
    if (!assigneeMember) {
      throw new ApiError(400, "Assignee must be a member of this project.");
    }
  }

  const maxPos = await prisma.task.aggregate({
    where: { projectId, status: data.status },
    _max: { position: true },
  });
  const nextPosition = (maxPos._max.position ?? -1) + 1;

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        title: data.title,
        description: data.description || null,
        status: data.status,
        priority: data.priority,
        position: nextPosition,
        dueDate: data.dueDate || null,
        completedAt: data.status === "COMPLETED" ? new Date() : null,
        projectId,
        assigneeId: data.assigneeId || null,
        createdById: actor.id,
      },
      include: taskInclude,
    });

    await logActivity(
      {
        projectId,
        userId: actor.id,
        taskId: created.id,
        action: "TASK_CREATED",
        entityType: "Task",
        entityId: created.id,
        summary: `${actor.name} created task '${created.title}'`,
      },
      tx
    );

    if (created.assigneeId) {
      await createNotification(
        {
          recipientId: created.assigneeId,
          actorId: actor.id,
          projectId,
          taskId: created.id,
          type: "TASK_ASSIGNED",
          title: "New task assigned",
          message: `${actor.name} assigned you '${created.title}'.`,
        },
        tx
      );
    }

    return created;
  });

  emitEvent(`project:${projectId}`, "task:created", task);
  return task;
}

async function getTaskById(taskId, userId) {
  const { task, membership } = await getTaskWithMembership(taskId, userId);
  return { ...task, myRole: membership.role };
}

async function updateTask(taskId, actor, updates) {
  const { task: existing, membership } = await getTaskWithMembership(taskId, actor.id);
  assertProjectWritable(existing.project);
  assertCanModifyTask(existing, membership, actor.id);

  // Developers cannot reassign tasks away to other team members
  if (
    updates.assigneeId !== undefined &&
    updates.assigneeId !== existing.assigneeId &&
    membership.role === "DEVELOPER"
  ) {
    throw new ApiError(403, "Only Admins or Project Managers can reassign tasks.");
  }

  if (updates.assigneeId) {
    const assigneeMember = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: existing.projectId, userId: updates.assigneeId },
      },
    });
    if (!assigneeMember) {
      throw new ApiError(400, "Assignee must be a member of this project.");
    }
  }

  const nextCompletedAt =
    updates.status === undefined
      ? existing.completedAt
      : updates.status === "COMPLETED"
      ? existing.completedAt || new Date()
      : null;

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.task.update({
      where: { id: taskId },
      data: { ...updates, completedAt: nextCompletedAt },
      include: taskInclude,
    });

    const assigneeChanged =
      updates.assigneeId !== undefined && updates.assigneeId !== existing.assigneeId;
    const statusChanged = updates.status !== undefined && updates.status !== existing.status;

    if (assigneeChanged && saved.assigneeId) {
      await logActivity(
        {
          projectId: existing.projectId,
          userId: actor.id,
          taskId: saved.id,
          action: "TASK_ASSIGNED",
          entityType: "Task",
          entityId: saved.id,
          summary: `${actor.name} assigned '${saved.title}' to ${saved.assignee?.name || "a member"}`,
        },
        tx
      );
      await createNotification(
        {
          recipientId: saved.assigneeId,
          actorId: actor.id,
          projectId: existing.projectId,
          taskId: saved.id,
          type: "TASK_ASSIGNED",
          title: "Task assigned to you",
          message: `${actor.name} assigned you '${saved.title}'.`,
        },
        tx
      );
    } else if (statusChanged) {
      await logActivity(
        {
          projectId: existing.projectId,
          userId: actor.id,
          taskId: saved.id,
          action: "TASK_STATUS_CHANGED",
          entityType: "Task",
          entityId: saved.id,
          summary: `${actor.name} moved '${saved.title}' to ${STATUS_LABELS[saved.status]}`,
        },
        tx
      );
      await createNotification(
        {
          recipientId: saved.createdById,
          actorId: actor.id,
          projectId: existing.projectId,
          taskId: saved.id,
          type: "TASK_STATUS_CHANGED",
          title: "Task status updated",
          message: `${actor.name} moved '${saved.title}' to ${STATUS_LABELS[saved.status]}.`,
        },
        tx
      );
    } else {
      await logActivity(
        {
          projectId: existing.projectId,
          userId: actor.id,
          taskId: saved.id,
          action: "TASK_UPDATED",
          entityType: "Task",
          entityId: saved.id,
          summary: `${actor.name} updated task '${saved.title}'`,
        },
        tx
      );
    }

    return saved;
  });

  emitEvent(`project:${existing.projectId}`, "task:updated", updated);
  return updated;
}

async function updateTaskStatus(taskId, actor, { status, position }) {
  const { task: existing, membership } = await getTaskWithMembership(taskId, actor.id);
  assertProjectWritable(existing.project);
  assertCanModifyTask(existing, membership, actor.id);

  const completedAt =
    status === "COMPLETED" ? existing.completedAt || new Date() : null;

  const updated = await prisma.$transaction(async (tx) => {
    // Re-index sibling positions in the target column cleanly
    const siblings = await tx.task.findMany({
      where: {
        projectId: existing.projectId,
        status,
        id: { not: taskId },
      },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });

    const clampedIndex = Math.max(0, Math.min(position, siblings.length));
    const orderedIds = siblings.map((s) => s.id);
    orderedIds.splice(clampedIndex, 0, taskId);

    await Promise.all(
      orderedIds.map((id, idx) =>
        tx.task.update({
          where: { id },
          data:
            id === taskId
              ? { status, position: idx, completedAt }
              : { position: idx },
        })
      )
    );

    const saved = await tx.task.findUnique({
      where: { id: taskId },
      include: taskInclude,
    });

    if (existing.status !== status) {
      await logActivity(
        {
          projectId: existing.projectId,
          userId: actor.id,
          taskId: saved.id,
          action: "TASK_STATUS_CHANGED",
          entityType: "Task",
          entityId: saved.id,
          summary: `${actor.name} moved '${saved.title}' to ${STATUS_LABELS[status]}`,
        },
        tx
      );

      const notifyRecipient =
        existing.assigneeId && existing.assigneeId !== actor.id
          ? existing.assigneeId
          : existing.createdById;

      await createNotification(
        {
          recipientId: notifyRecipient,
          actorId: actor.id,
          projectId: existing.projectId,
          taskId: saved.id,
          type: "TASK_STATUS_CHANGED",
          title: "Task status changed",
          message: `${actor.name} moved '${saved.title}' to ${STATUS_LABELS[status]}.`,
        },
        tx
      );
    }

    return saved;
  });

  emitEvent(`project:${existing.projectId}`, "task:moved", updated);
  return updated;
}

async function deleteTask(taskId, actor) {
  const { task: existing, membership } = await getTaskWithMembership(taskId, actor.id);
  assertProjectWritable(existing.project);

  if (membership.role !== "ADMIN" && membership.role !== "PROJECT_MANAGER") {
    throw new ApiError(403, "Only Admins or Project Managers can delete tasks.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.delete({ where: { id: taskId } });

    await logActivity(
      {
        projectId: existing.projectId,
        userId: actor.id,
        action: "TASK_DELETED",
        entityType: "Task",
        entityId: taskId,
        summary: `${actor.name} deleted task '${existing.title}'`,
      },
      tx
    );
  });

  emitEvent(`project:${existing.projectId}`, "task:deleted", { id: taskId });
}

module.exports = {
  getTaskWithMembership,
  listProjectTasks,
  listMyTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
