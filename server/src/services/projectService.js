const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const { publicUserSelect } = require("../utils/jwt");
const { logActivity } = require("./activityService");
const { createNotification } = require("./notificationService");

function computeProjectMetrics(tasks = []) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < new Date()
  ).length;
  const completionPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return { totalTasks, completedTasks, overdueTasks, completionPercentage };
}

async function listUserProjects(userId, { search, status, archived, page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;

  const where = {
    members: { some: { userId } },
    ...(archived !== undefined ? { isArchived: archived } : { isArchived: false }),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { joinedAt: "asc" },
        },
        tasks: {
          select: { status: true, dueDate: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.project.count({ where }),
  ]);

  const enriched = projects.map(({ tasks, ...project }) => {
    const myMembership = project.members.find((m) => m.userId === userId);
    return {
      ...project,
      myRole: myMembership?.role || "VIEWER",
      metrics: computeProjectMetrics(tasks),
    };
  });

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function createProject(user, { name, description, status, deadline }) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        name,
        description: description || null,
        status: status || "PLANNING",
        deadline: deadline || null,
        ownerId: user.id,
        members: {
          create: {
            userId: user.id,
            role: "ADMIN",
            responsibility: "Project Owner",
          },
        },
      },
      include: {
        owner: { select: publicUserSelect },
        members: {
          include: { user: { select: publicUserSelect } },
        },
      },
    });

    await logActivity(
      {
        projectId: project.id,
        userId: user.id,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: project.id,
        summary: `${user.name} created project '${project.name}'`,
      },
      tx
    );

    return {
      ...project,
      myRole: "ADMIN",
      metrics: { totalTasks: 0, completedTasks: 0, overdueTasks: 0, completionPercentage: 0 },
    };
  });
}

async function getProjectById(projectId, userId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      owner: { select: publicUserSelect },
      members: {
        include: { user: { select: publicUserSelect } },
        orderBy: { joinedAt: "asc" },
      },
      tasks: {
        select: { status: true, dueDate: true },
      },
    },
  });

  if (!project) {
    throw new ApiError(404, "Project not found.");
  }

  const { tasks, ...rest } = project;
  const myMembership = project.members.find((m) => m.userId === userId);

  return {
    ...rest,
    myRole: myMembership?.role || "VIEWER",
    metrics: computeProjectMetrics(tasks),
  };
}

async function updateProject(projectId, user, updates) {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, isArchived: true },
  });
  if (!existing) {
    throw new ApiError(404, "Project not found.");
  }
  if (existing.isArchived) {
    throw new ApiError(400, "Cannot edit an archived project. Restore it first.");
  }

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.update({
      where: { id: projectId },
      data: updates,
      include: {
        owner: { select: publicUserSelect },
        tasks: { select: { status: true, dueDate: true } },
      },
    });

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: "PROJECT_UPDATED",
        entityType: "Project",
        entityId: projectId,
        summary: `${user.name} updated project '${project.name}'`,
      },
      tx
    );

    const { tasks, ...rest } = project;
    return { ...rest, metrics: computeProjectMetrics(tasks) };
  });
}

async function archiveProject(projectId, user, isArchived) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.update({
      where: { id: projectId },
      data: {
        isArchived,
        ...(isArchived ? { status: "ARCHIVED" } : { status: "ACTIVE" }),
      },
    });

    await logActivity(
      {
        projectId,
        userId: user.id,
        action: "PROJECT_ARCHIVED",
        entityType: "Project",
        entityId: projectId,
        summary: `${user.name} ${isArchived ? "archived" : "restored"} project '${project.name}'`,
      },
      tx
    );

    return project;
  });
}

async function deleteProject(projectId) {
  await prisma.project.delete({ where: { id: projectId } });
}

async function listProjectMembers(projectId) {
  return prisma.projectMember.findMany({
    where: { projectId },
    include: { user: { select: publicUserSelect } },
    orderBy: { joinedAt: "asc" },
  });
}

async function addProjectMember(projectId, actor, actorRole, { email, role, responsibility }) {
  // Only ADMIN can grant ADMIN role
  if (role === "ADMIN" && actorRole !== "ADMIN") {
    throw new ApiError(403, "Only a project Admin can assign the Admin role.");
  }

  const targetUser = await prisma.user.findUnique({
    where: { email },
    select: publicUserSelect,
  });

  if (!targetUser) {
    throw new ApiError(404, "No TaskFlow account found with that email address.");
  }

  const existing = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: targetUser.id } },
  });

  if (existing) {
    throw new ApiError(409, "This user is already a member of the project.");
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, isArchived: true },
  });

  if (!project) {
    throw new ApiError(404, "Project not found.");
  }
  if (project.isArchived) {
    throw new ApiError(400, "Cannot add members to an archived project.");
  }

  return prisma.$transaction(async (tx) => {
    const member = await tx.projectMember.create({
      data: {
        projectId,
        userId: targetUser.id,
        role,
        responsibility: responsibility || null,
      },
      include: { user: { select: publicUserSelect } },
    });

    await logActivity(
      {
        projectId,
        userId: actor.id,
        action: "MEMBER_ADDED",
        entityType: "ProjectMember",
        entityId: member.id,
        summary: `${actor.name} added ${targetUser.name} as ${role.replace("_", " ")}`,
      },
      tx
    );

    await createNotification(
      {
        recipientId: targetUser.id,
        actorId: actor.id,
        projectId,
        type: "PROJECT_INVITATION",
        title: "Added to project",
        message: `${actor.name} added you to '${project.name}' as ${role.replace("_", " ")}.`,
      },
      tx
    );

    return member;
  });
}

async function updateProjectMember(projectId, memberId, actor, actorRole, updates) {
  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    include: {
      user: { select: publicUserSelect },
      project: { select: { ownerId: true, isArchived: true } },
    },
  });

  if (!member) {
    throw new ApiError(404, "Team member not found in this project.");
  }
  if (member.project.isArchived) {
    throw new ApiError(400, "Cannot update members of an archived project.");
  }

  if (member.userId === member.project.ownerId && updates.role && updates.role !== "ADMIN") {
    throw new ApiError(400, "Cannot demote the project owner.");
  }

  // Non-Admins cannot modify Admin members or promote someone to Admin
  if (actorRole !== "ADMIN" && (member.role === "ADMIN" || updates.role === "ADMIN")) {
    throw new ApiError(403, "Only a project Admin can manage Admin roles.");
  }

  // Prevent demoting the sole Admin
  if (member.role === "ADMIN" && updates.role && updates.role !== "ADMIN") {
    const adminCount = await prisma.projectMember.count({
      where: { projectId, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      throw new ApiError(400, "Cannot demote the sole Admin of this project.");
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.projectMember.update({
      where: { id: memberId },
      data: updates,
      include: { user: { select: publicUserSelect } },
    });

    if (updates.role && updates.role !== member.role) {
      await logActivity(
        {
          projectId,
          userId: actor.id,
          action: "MEMBER_ROLE_CHANGED",
          entityType: "ProjectMember",
          entityId: memberId,
          summary: `${actor.name} changed ${member.user.name}'s role to ${updates.role.replace("_", " ")}`,
        },
        tx
      );
    }

    return updated;
  });
}

async function removeProjectMember(projectId, memberId, actor, actorRole) {
  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    include: {
      user: { select: { id: true, name: true } },
      project: { select: { ownerId: true, isArchived: true } },
    },
  });

  if (!member) {
    throw new ApiError(404, "Team member not found in this project.");
  }
  if (member.project.isArchived) {
    throw new ApiError(400, "Cannot remove members from an archived project.");
  }
  if (member.userId === member.project.ownerId) {
    throw new ApiError(400, "Cannot remove the project owner.");
  }

  if (actorRole !== "ADMIN" && member.role === "ADMIN") {
    throw new ApiError(403, "Only a project Admin can remove another Admin.");
  }

  if (member.role === "ADMIN") {
    const adminCount = await prisma.projectMember.count({
      where: { projectId, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      throw new ApiError(400, "Cannot remove the sole Admin from this project.");
    }
  }

  await prisma.$transaction(async (tx) => {
    // Unassign open tasks in this project belonging to the removed member
    await tx.task.updateMany({
      where: { projectId, assigneeId: member.userId },
      data: { assigneeId: null },
    });

    await tx.projectMember.delete({ where: { id: memberId } });

    await logActivity(
      {
        projectId,
        userId: actor.id,
        action: "MEMBER_REMOVED",
        entityType: "ProjectMember",
        entityId: memberId,
        summary: `${actor.name} removed ${member.user.name} from the project`,
      },
      tx
    );
  });
}

module.exports = {
  listUserProjects,
  createProject,
  getProjectById,
  updateProject,
  archiveProject,
  deleteProject,
  listProjectMembers,
  addProjectMember,
  updateProjectMember,
  removeProjectMember,
};
