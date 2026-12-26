const express = require("express");
const taskController = require("../controllers/taskController");
const commentController = require("../controllers/commentController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const {
  taskIdParams,
  listMyTasksSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} = require("../validators/taskValidator");
const { listCommentsSchema, createCommentSchema } = require("../validators/commentValidator");

const router = express.Router();

router.use(requireAuth);

// Keep static /my route above /:taskId so Express does not treat "my" as a UUID
router.get("/my", validate(listMyTasksSchema), taskController.listMyTasks);

router.get("/:taskId", validate(taskIdParams), taskController.getTask);
router.patch("/:taskId", validate(updateTaskSchema), taskController.updateTask);
router.patch("/:taskId/status", validate(updateTaskStatusSchema), taskController.updateTaskStatus);
router.delete("/:taskId", validate(taskIdParams), taskController.deleteTask);

// Task comments
router.get("/:taskId/comments", validate(listCommentsSchema), commentController.listComments);
router.post("/:taskId/comments", validate(createCommentSchema), commentController.createComment);

module.exports = router;
