const express = require("express");
const commentController = require("../controllers/commentController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const { updateCommentSchema, commentIdParams } = require("../validators/commentValidator");

const router = express.Router();

router.use(requireAuth);

router.patch("/:commentId", validate(updateCommentSchema), commentController.updateComment);
router.delete("/:commentId", validate(commentIdParams), commentController.deleteComment);

module.exports = router;
