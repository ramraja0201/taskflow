const { z } = require("zod");

const taskStatuses = ["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"];
const taskPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const sortOptions = ["newest", "oldest", "dueDate_asc", "dueDate_desc", "priority_desc", "position"];

const taskIdParams = {
  params: z.object({
    taskId: z.string().uuid("Invalid task ID"),
  }),
};

const listProjectTasksSchema = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
  }),
  query: z.object({
    search: z.string().trim().max(150).optional(),
    status: z.enum(taskStatuses).optional(),
    priority: z.enum(taskPriorities).optional(),
    assigneeId: z.string().uuid().optional(),
    dueBefore: z.coerce.date().optional(),
    dueAfter: z.coerce.date().optional(),
    overdue: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => val === "true"),
    sort: z.enum(sortOptions).default("position"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  }),
};

const listMyTasksSchema = {
  query: z.object({
    search: z.string().trim().max(150).optional(),
    status: z.enum(taskStatuses).optional(),
    priority: z.enum(taskPriorities).optional(),
    overdue: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => val === "true"),
    sort: z.enum(sortOptions).default("dueDate_asc"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
};

const createTaskSchema = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
  }),
  body: z.object({
    title: z.string().trim().min(2, "Task title must be at least 2 characters").max(200),
    description: z.string().trim().max(4000).nullable().optional(),
    status: z.enum(taskStatuses).default("TODO"),
    priority: z.enum(taskPriorities).default("MEDIUM"),
    dueDate: z.coerce.date().nullable().optional(),
    assigneeId: z.string().uuid("Invalid assignee ID").nullable().optional(),
  }),
};

const updateTaskSchema = {
  params: taskIdParams.params,
  body: z
    .object({
      title: z.string().trim().min(2).max(200).optional(),
      description: z.string().trim().max(4000).nullable().optional(),
      status: z.enum(taskStatuses).optional(),
      priority: z.enum(taskPriorities).optional(),
      dueDate: z.coerce.date().nullable().optional(),
      assigneeId: z.string().uuid("Invalid assignee ID").nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Provide at least one field to update",
    }),
};

const updateTaskStatusSchema = {
  params: taskIdParams.params,
  body: z.object({
    status: z.enum(taskStatuses),
    position: z.number().int().min(0).default(0),
  }),
};

module.exports = {
  taskIdParams,
  listProjectTasksSchema,
  listMyTasksSchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
};
