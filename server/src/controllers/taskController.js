const taskService = require("../services/taskService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listProjectTasks = asyncHandler(async (req, res) => {
  const { items, meta } = await taskService.listProjectTasks(req.params.projectId, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Tasks retrieved successfully",
    data: { tasks: items },
    meta,
  });
});

const listMyTasks = asyncHandler(async (req, res) => {
  const { items, meta } = await taskService.listMyTasks(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Assigned tasks retrieved successfully",
    data: { tasks: items },
    meta,
  });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.params.projectId, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Task created successfully",
    data: { task },
  });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.taskId, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Task retrieved successfully",
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.taskId, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Task updated successfully",
    data: { task },
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskStatus(req.params.taskId, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Task status updated successfully",
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.params.taskId, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Task deleted successfully",
    data: null,
  });
});

module.exports = {
  listProjectTasks,
  listMyTasks,
  createTask,
  getTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
