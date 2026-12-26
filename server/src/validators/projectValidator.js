const { z } = require("zod");

const projectStatuses = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"];
const projectRoles = ["ADMIN", "PROJECT_MANAGER", "DEVELOPER", "VIEWER"];

const projectIdParams = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
  }),
};

const listProjectsSchema = {
  query: z.object({
    search: z.string().trim().max(150).optional(),
    status: z.enum(projectStatuses).optional(),
    archived: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === "true")),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

const createProjectSchema = {
  body: z.object({
    name: z.string().trim().min(2, "Project name must be at least 2 characters").max(150),
    description: z.string().trim().max(2000).nullable().optional(),
    status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]).default("PLANNING"),
    deadline: z.coerce.date().nullable().optional(),
  }),
};

const updateProjectSchema = {
  params: projectIdParams.params,
  body: z
    .object({
      name: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]).optional(),
      deadline: z.coerce.date().nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Provide at least one field to update",
    }),
};

const archiveProjectSchema = {
  params: projectIdParams.params,
  body: z.object({
    isArchived: z.boolean(),
  }),
};

const addMemberSchema = {
  params: projectIdParams.params,
  body: z.object({
    email: z.string().trim().toLowerCase().email("Please enter a valid user email"),
    role: z.enum(projectRoles).default("DEVELOPER"),
    responsibility: z.string().trim().max(150).nullable().optional(),
  }),
};

const updateMemberSchema = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
    memberId: z.string().uuid("Invalid member ID"),
  }),
  body: z
    .object({
      role: z.enum(projectRoles).optional(),
      responsibility: z.string().trim().max(150).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Provide role or responsibility to update",
    }),
};

const removeMemberSchema = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
    memberId: z.string().uuid("Invalid member ID"),
  }),
};

const activityQuerySchema = {
  params: projectIdParams.params,
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
};

module.exports = {
  projectIdParams,
  listProjectsSchema,
  createProjectSchema,
  updateProjectSchema,
  archiveProjectSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
  activityQuerySchema,
};
