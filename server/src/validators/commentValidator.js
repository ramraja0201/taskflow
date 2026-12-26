const { z } = require("zod");

const listCommentsSchema = {
  params: z.object({
    taskId: z.string().uuid("Invalid task ID"),
  }),
};

const createCommentSchema = {
  params: z.object({
    taskId: z.string().uuid("Invalid task ID"),
  }),
  body: z.object({
    content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  }),
};

const updateCommentSchema = {
  params: z.object({
    commentId: z.string().uuid("Invalid comment ID"),
  }),
  body: z.object({
    content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  }),
};

const commentIdParams = {
  params: z.object({
    commentId: z.string().uuid("Invalid comment ID"),
  }),
};

module.exports = {
  listCommentsSchema,
  createCommentSchema,
  updateCommentSchema,
  commentIdParams,
};
