const prisma = require("../config/db");

async function getDashboardSummary(userId) {
  const now = new Date();
  const nextWeek = new Date();
  nextWeek.setDate(now.getDate() + 7);

  // Find all project IDs the user participates in
  const memberships = await prisma.projectMember.findMany({
    where: { userId, project: { isArchived: false } },
    select: { projectId: true },
  });
  const projectIds = memberships.map((m) => m.projectId);

  const [
    totalProjects,
    activeProjects,
    completedProjects,
    totalAssignedTasks,
    pendingTasks,
    completedTasks,
    overdueTasks,
    upcomingDeadlines,
    recentActivity,
  ] = await Promise.all([
    prisma.project.count({
      where: { id: { in: projectIds }, isArchived: false },
    }),
    prisma.project.count({
      where: { id: { in: projectIds }, isArchived: false, status: "ACTIVE" },
    }),
    prisma.project.count({
      where: { id: { in: projectIds }, isArchived: false, status: "COMPLETED" },
    }),
    prisma.task.count({
      where: { assigneeId: userId, project: { isArchived: false } },
    }),
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: { not: "COMPLETED" },
        project: { isArchived: false },
      },
    }),
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: "COMPLETED",
        project: { isArchived: false },
      },
    }),
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: { not: "COMPLETED" },
        dueDate: { lt: now },
        project: { isArchived: false },
      },
    }),
    prisma.task.findMany({
      where: {
        projectId: { in: projectIds },
        status: { not: "COMPLETED" },
        dueDate: { gte: now, lte: nextWeek },
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, avatarUrl: true } },
      },
      orderBy: { dueDate: "asc" },
      take: 6,
    }),
    prisma.activityLog.findMany({
      where: { projectId: { in: projectIds } },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    stats: {
      totalProjects,
      activeProjects,
      completedProjects,
      totalAssignedTasks,
      pendingTasks,
      completedTasks,
      overdueTasks,
    },
    upcomingDeadlines,
    recentActivity,
  };
}

module.exports = { getDashboardSummary };
