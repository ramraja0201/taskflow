require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding TaskFlow database...");

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // Idempotent user creation via upsert
  const [admin, manager, developer, viewer] = await Promise.all([
    prisma.user.upsert({
      where: { email: "admin@taskflow.dev" },
      update: {},
      create: {
        name: "Aarav Sharma",
        email: "admin@taskflow.dev",
        passwordHash,
        jobTitle: "Engineering Lead",
      },
    }),
    prisma.user.upsert({
      where: { email: "pm@taskflow.dev" },
      update: {},
      create: {
        name: "Priya Nair",
        email: "pm@taskflow.dev",
        passwordHash,
        jobTitle: "Product Manager",
      },
    }),
    prisma.user.upsert({
      where: { email: "dev@taskflow.dev" },
      update: {},
      create: {
        name: "Rohan Verma",
        email: "dev@taskflow.dev",
        passwordHash,
        jobTitle: "Full-Stack Developer",
      },
    }),
    prisma.user.upsert({
      where: { email: "viewer@taskflow.dev" },
      update: {},
      create: {
        name: "Meera Patel",
        email: "viewer@taskflow.dev",
        passwordHash,
        jobTitle: "Stakeholder",
      },
    }),
  ]);

  // Avoid duplicating demo projects if seed runs more than once
  const existingProject = await prisma.project.findFirst({
    where: { name: "TaskFlow Web Platform", ownerId: admin.id },
  });

  if (existingProject) {
    console.log("Seed data already exists. Skipping project/task creation.");
    return;
  }

  const daysFromNow = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  };

  const webProject = await prisma.project.create({
    data: {
      name: "TaskFlow Web Platform",
      description:
        "Core SaaS workspace redesign with Kanban workflows, analytics, and team collaboration.",
      status: "ACTIVE",
      deadline: daysFromNow(28),
      ownerId: admin.id,
      members: {
        create: [
          { userId: admin.id, role: "ADMIN", responsibility: "Architecture & Code Reviews" },
          { userId: manager.id, role: "PROJECT_MANAGER", responsibility: "Sprint Planning & Delivery" },
          { userId: developer.id, role: "DEVELOPER", responsibility: "API & React Frontend" },
          { userId: viewer.id, role: "VIEWER", responsibility: "Progress Monitoring" },
        ],
      },
    },
  });

  const mobileProject = await prisma.project.create({
    data: {
      name: "Client Onboarding Portal",
      description:
        "Self-serve onboarding checklist, document uploads, and automated status updates.",
      status: "PLANNING",
      deadline: daysFromNow(45),
      ownerId: manager.id,
      members: {
        create: [
          { userId: manager.id, role: "ADMIN", responsibility: "Project Owner" },
          { userId: developer.id, role: "DEVELOPER", responsibility: "Backend Endpoints" },
          { userId: admin.id, role: "PROJECT_MANAGER", responsibility: "Technical Oversight" },
        ],
      },
    },
  });

  const [t1, t2, t3, t4] = await Promise.all([
    prisma.task.create({
      data: {
        title: "Design normalized PostgreSQL schema",
        description: "Model Users, Projects, ProjectMembers, Tasks, Comments, Notifications, and ActivityLogs.",
        status: "COMPLETED",
        priority: "HIGH",
        position: 0,
        dueDate: daysFromNow(-2),
        completedAt: daysFromNow(-3),
        projectId: webProject.id,
        assigneeId: admin.id,
        createdById: admin.id,
      },
    }),
    prisma.task.create({
      data: {
        title: "Implement JWT authentication middleware",
        description: "Support httpOnly cookies and Bearer tokens with strict role validation.",
        status: "IN_REVIEW",
        priority: "URGENT",
        position: 0,
        dueDate: daysFromNow(2),
        projectId: webProject.id,
        assigneeId: developer.id,
        createdById: manager.id,
      },
    }),
    prisma.task.create({
      data: {
        title: "Build interactive Kanban drag-and-drop board",
        description: "Enable moving tasks across To Do, In Progress, In Review, and Completed lanes.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        position: 0,
        dueDate: daysFromNow(6),
        projectId: webProject.id,
        assigneeId: developer.id,
        createdById: manager.id,
      },
    }),
    prisma.task.create({
      data: {
        title: "Draft API documentation for Postman collection",
        description: "Document auth, project, task, comment, and analytics endpoints with example payloads.",
        status: "TODO",
        priority: "MEDIUM",
        position: 0,
        dueDate: daysFromNow(10),
        projectId: webProject.id,
        assigneeId: manager.id,
        createdById: admin.id,
      },
    }),
  ]);

  await prisma.task.create({
    data: {
      title: "Define onboarding checklist requirements",
      description: "Gather feedback from customer success on required onboarding milestones.",
      status: "TODO",
      priority: "MEDIUM",
      position: 0,
      dueDate: daysFromNow(12),
      projectId: mobileProject.id,
      assigneeId: manager.id,
      createdById: manager.id,
    },
  });

  await prisma.comment.createMany({
    data: [
      {
        taskId: t2.id,
        authorId: manager.id,
        content: "Make sure rate limiting is applied to both /login and /register endpoints.",
      },
      {
        taskId: t2.id,
        authorId: developer.id,
        content: "Added express-rate-limit middleware and Zod validation. Ready for review.",
      },
    ],
  });

  await prisma.activityLog.createMany({
    data: [
      {
        projectId: webProject.id,
        userId: admin.id,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: webProject.id,
        summary: "Aarav Sharma created project TaskFlow Web Platform",
      },
      {
        projectId: webProject.id,
        userId: admin.id,
        taskId: t1.id,
        action: "TASK_STATUS_CHANGED",
        entityType: "Task",
        entityId: t1.id,
        summary: "Aarav Sharma marked 'Design normalized PostgreSQL schema' as Completed",
      },
      {
        projectId: webProject.id,
        userId: developer.id,
        taskId: t3.id,
        action: "TASK_STATUS_CHANGED",
        entityType: "Task",
        entityId: t3.id,
        summary: "Rohan Verma moved 'Build interactive Kanban drag-and-drop board' to In Progress",
      },
      {
        projectId: webProject.id,
        userId: manager.id,
        taskId: t4.id,
        action: "TASK_CREATED",
        entityType: "Task",
        entityId: t4.id,
        summary: "Priya Nair created task 'Draft API documentation for Postman collection'",
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        recipientId: developer.id,
        actorId: manager.id,
        projectId: webProject.id,
        taskId: t2.id,
        type: "TASK_ASSIGNED",
        title: "New task assigned",
        message: "Priya Nair assigned you 'Implement JWT authentication middleware'.",
      },
      {
        recipientId: developer.id,
        actorId: manager.id,
        projectId: webProject.id,
        taskId: t2.id,
        type: "NEW_COMMENT",
        title: "New comment on your task",
        message: "Priya Nair commented on 'Implement JWT authentication middleware'.",
      },
      {
        recipientId: viewer.id,
        actorId: admin.id,
        projectId: webProject.id,
        type: "PROJECT_INVITATION",
        title: "Added to project",
        message: "Aarav Sharma added you to 'TaskFlow Web Platform' as Viewer.",
      },
    ],
  });

  console.log("Seed complete! Demo accounts use password: Password123!");
  console.log(" - admin@taskflow.dev");
  console.log(" - pm@taskflow.dev");
  console.log(" - dev@taskflow.dev");
  console.log(" - viewer@taskflow.dev");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
