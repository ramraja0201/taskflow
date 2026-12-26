const projectService = require("../services/projectService");
const activityService = require("../services/activityService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listProjects = asyncHandler(async (req, res) => {
  const { items, meta } = await projectService.listUserProjects(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Projects retrieved successfully",
    data: { projects: items },
    meta,
  });
});

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Project created successfully",
    data: { project },
  });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.projectId, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Project retrieved successfully",
    data: { project },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.projectId, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Project updated successfully",
    data: { project },
  });
});

const archiveProject = asyncHandler(async (req, res) => {
  const project = await projectService.archiveProject(
    req.params.projectId,
    req.user,
    req.body.isArchived
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: req.body.isArchived ? "Project archived successfully" : "Project restored successfully",
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.params.projectId);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Project deleted successfully",
    data: null,
  });
});

const listMembers = asyncHandler(async (req, res) => {
  const members = await projectService.listProjectMembers(req.params.projectId);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Team members retrieved successfully",
    data: { members },
  });
});

const addMember = asyncHandler(async (req, res) => {
  const member = await projectService.addProjectMember(
    req.params.projectId,
    req.user,
    req.membership.role,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: "Team member added successfully",
    data: { member },
  });
});

const updateMember = asyncHandler(async (req, res) => {
  const member = await projectService.updateProjectMember(
    req.params.projectId,
    req.params.memberId,
    req.user,
    req.membership.role,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Team member updated successfully",
    data: { member },
  });
});

const removeMember = asyncHandler(async (req, res) => {
  await projectService.removeProjectMember(
    req.params.projectId,
    req.params.memberId,
    req.user,
    req.membership.role
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Team member removed successfully",
    data: null,
  });
});

const getActivity = asyncHandler(async (req, res) => {
  const { items, meta } = await activityService.getProjectActivity(req.params.projectId, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Project activity retrieved successfully",
    data: { activity: items },
    meta,
  });
});

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  archiveProject,
  deleteProject,
  listMembers,
  addMember,
  updateMember,
  removeMember,
  getActivity,
};
