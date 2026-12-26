const prisma = require("../config/db");

function buildCompletionTrend(tasks, days) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = new Map();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, {
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      completed: 0,
    });
  }

  tasks.forEach((task) => {
    if (task.status !== "COMPLETED" || !task.completedAt) return;
    const key = new Date(task.completedAt).toISOString().slice(0, 10);
    if (buckets.has(key)) {
      buckets.get(key).completed += 1;
    }
  });

  return Array.from(buckets.values());
}

async function getWorkspaceAnalytics(userId, { days = 30 } = {}) {
  const now = new Date();

  const projects = await prisma.project.findMany({
    where: {
      members: { some: { userId } },
      isArchived: false,
    },
    include: {
      tasks: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          completedAt: true,
          assigneeId: true,
          assignee: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const statusCounts = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 };
  const priorityCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
  const workloadMap = new Map();
  const allTasks = [];
  const overdueList = [];

  let activeProjects = 0;
  let completedProjects = 0;
  let totalTasks = 0;
  let completedTasks = 0;
  let pendingTasks = 0;
  let overdueTasks = 0;

  const projectProgress = projects.map((project) => {
    if (project.status === "ACTIVE") activeProjects += 1;
    if (project.status === "COMPLETED") completedProjects += 1;

    const pTotal = project.tasks.length;
    const pDone = project.tasks.filter((t) => t.status === "COMPLETED").length;
    const pOverdue = project.tasks.filter(
      (t) => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < now
    ).length;

    project.tasks.forEach((task) => {
      allTasks.push(task);
      totalTasks += 1;
      statusCounts[task.status] += 1;
      priorityCounts[task.priority] += 1;

      const isOverdue =
        task.status !== "COMPLETED" && task.dueDate && new Date(task.dueDate) < now;

      if (task.status === "COMPLETED") {
        completedTasks += 1;
      } else {
        pendingTasks += 1;
        if (isOverdue) {
          overdueTasks += 1;
          overdueList.push({
            id: task.id,
            title: task.title,
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate,
            projectId: project.id,
            projectName: project.name,
            assignee: task.assignee,
          });
        }
      }

      if (task.assignee) {
        const current = workloadMap.get(task.assignee.id) || {
          userId: task.assignee.id,
          name: task.assignee.name,
          avatarUrl: task.assignee.avatarUrl,
          total: 0,
          completed: 0,
          pending: 0,
          overdue: 0,
        };
        current.total += 1;
        if (task.status === "COMPLETED") {
          current.completed += 1;
        } else {
          current.pending += 1;
          if (isOverdue) current.overdue += 1;
        }
        workloadMap.set(task.assignee.id, current);
      }
    });

    return {
      projectId: project.id,
      name: project.name,
      status: project.status,
      totalTasks: pTotal,
      completedTasks: pDone,
      pendingTasks: pTotal - pDone,
      overdueTasks: pOverdue,
      completionPercentage: pTotal === 0 ? 0 : Math.round((pDone / pTotal) * 100),
    };
  });

  const teamWorkload = Array.from(workloadMap.values())
    .map((entry) => ({
      ...entry,
      completionRate: entry.total === 0 ? 0 : Math.round((entry.completed / entry.total) * 100),
    }))
    .sort((a, b) => b.total - a.total);

  overdueList.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return {
    rangeDays: days,
    overview: {
      totalProjects: projects.length,
      activeProjects,
      completedProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      completionRate: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    },
    completionTrends: buildCompletionTrend(allTasks, days),
    statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    priorityDistribution: Object.entries(priorityCounts).map(([priority, count]) => ({
      priority,
      count,
    })),
    projectProgress,
    teamWorkload,
    overdueList: overdueList.slice(0, 15),
  };
}

async function getProjectAnalytics(projectId, { days = 30 } = {}) {
  const now = new Date();

  const [members, tasks] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    }),
    prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueDate: true,
        completedAt: true,
        assigneeId: true,
      },
    }),
  ]);

  const statusCounts = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 };
  const priorityCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
  const memberStats = new Map();

  members.forEach((m) => {
    memberStats.set(m.user.id, {
      userId: m.user.id,
      name: m.user.name,
      role: m.role,
      avatarUrl: m.user.avatarUrl,
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
    });
  });

  const overdueList = [];

  tasks.forEach((task) => {
    statusCounts[task.status] += 1;
    priorityCounts[task.priority] += 1;

    const isOverdue = task.status !== "COMPLETED" && task.dueDate && new Date(task.dueDate) < now;
    if (isOverdue) {
      overdueList.push({
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        assigneeId: task.assigneeId,
        assigneeName: task.assigneeId ? memberStats.get(task.assigneeId)?.name || null : null,
      });
    }

    if (task.assigneeId && memberStats.has(task.assigneeId)) {
      const entry = memberStats.get(task.assigneeId);
      entry.total += 1;
      if (task.status === "COMPLETED") {
        entry.completed += 1;
      } else {
        entry.pending += 1;
        if (isOverdue) entry.overdue += 1;
      }
    }
  });

  const totalTasks = tasks.length;
  const completedTasks = statusCounts.COMPLETED;
  overdueList.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return {
    rangeDays: days,
    summary: {
      totalTasks,
      completedTasks,
      pendingTasks: totalTasks - completedTasks,
      overdueTasks: overdueList.length,
      completionPercentage: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
    },
    completionTrends: buildCompletionTrend(tasks, days),
    statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    priorityDistribution: Object.entries(priorityCounts).map(([priority, count]) => ({
      priority,
      count,
    })),
    teamWorkload: Array.from(memberStats.values()).map((entry) => ({
      ...entry,
      completionRate: entry.total === 0 ? 0 : Math.round((entry.completed / entry.total) * 100),
    })),
    overdueList,
  };
}

module.exports = { getWorkspaceAnalytics, getProjectAnalytics };
