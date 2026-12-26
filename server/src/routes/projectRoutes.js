const express = require("express");
const projectController = require("../controllers/projectController");
const taskController = require("../controllers/taskController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const { requireProjectRole } = require("../middleware/rbac");
const {
  projectIdParams,
  listProjectsSchema,
  createProjectSchema,
  updateProjectSchema,
  archiveProjectSchema,
  addMemberSchema,
  updateMemberSchema,
  removeMemberSchema,
  activityQuerySchema,
} = require("../validators/projectValidator");
const { listProjectTasksSchema, createTaskSchema } = require("../validators/taskValidator");

const router = express.Router();

router.use(requireAuth);

// Project CRUD
router.get("/", validate(listProjectsSchema), projectController.listProjects);
router.post("/", validate(createProjectSchema), projectController.createProject);

router.get(
  "/:projectId",
  validate(projectIdParams),
  requireProjectRole(),
  projectController.getProject
);
router.patch(
  "/:projectId",
  validate(updateProjectSchema),
  requireProjectRole(["ADMIN", "PROJECT_MANAGER"]),
  projectController.updateProject
);
router.patch(
  "/:projectId/archive",
  validate(archiveProjectSchema),
  requireProjectRole(["ADMIN"]),
  projectController.archiveProject
);
router.delete(
  "/:projectId",
  validate(projectIdParams),
  requireProjectRole(["ADMIN"]),
  projectController.deleteProject
);

// Team members
router.get(
  "/:projectId/members",
  validate(projectIdParams),
  requireProjectRole(),
  projectController.listMembers
);
router.post(
  "/:projectId/members",
  validate(addMemberSchema),
  requireProjectRole(["ADMIN", "PROJECT_MANAGER"]),
  projectController.addMember
);
router.patch(
  "/:projectId/members/:memberId",
  validate(updateMemberSchema),
  requireProjectRole(["ADMIN", "PROJECT_MANAGER"]),
  projectController.updateMember
);
router.delete(
  "/:projectId/members/:memberId",
  validate(removeMemberSchema),
  requireProjectRole(["ADMIN", "PROJECT_MANAGER"]),
  projectController.removeMember
);

// Project activity log
router.get(
  "/:projectId/activity",
  validate(activityQuerySchema),
  requireProjectRole(),
  projectController.getActivity
);

// Project-scoped task list & creation
router.get(
  "/:projectId/tasks",
  validate(listProjectTasksSchema),
  requireProjectRole(),
  taskController.listProjectTasks
);
router.post(
  "/:projectId/tasks",
  validate(createTaskSchema),
  requireProjectRole(["ADMIN", "PROJECT_MANAGER", "DEVELOPER"]),
  taskController.createTask
);

module.exports = router;
