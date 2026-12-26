import api from "./api";

export const commentService = {
  async listComments(taskId) {
    const { data } = await api.get(`/tasks/${taskId}/comments`);
    return data.data.comments;
  },

  async createComment(taskId, content) {
    const { data } = await api.post(`/tasks/${taskId}/comments`, { content });
    return data.data.comment;
  },

  async updateComment(commentId, content) {
    const { data } = await api.patch(`/comments/${commentId}`, { content });
    return data.data.comment;
  },

  async deleteComment(commentId) {
    const { data } = await api.delete(`/comments/${commentId}`);
    return data;
  },
};
