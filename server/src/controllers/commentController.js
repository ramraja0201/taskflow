const commentService = require("../services/commentService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listComments = asyncHandler(async (req, res) => {
  const comments = await commentService.listComments(req.params.taskId, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Comments retrieved successfully",
    data: { comments },
  });
});

const createComment = asyncHandler(async (req, res) => {
  const comment = await commentService.createComment(req.params.taskId, req.user, req.body.content);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Comment posted successfully",
    data: { comment },
  });
});

const updateComment = asyncHandler(async (req, res) => {
  const comment = await commentService.updateComment(
    req.params.commentId,
    req.user,
    req.body.content
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Comment updated successfully",
    data: { comment },
  });
});

const deleteComment = asyncHandler(async (req, res) => {
  await commentService.deleteComment(req.params.commentId, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Comment deleted successfully",
    data: null,
  });
});

module.exports = { listComments, createComment, updateComment, deleteComment };
