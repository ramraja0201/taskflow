import api from "./api";

export const taskService = {
  async listMyTasks(params = {}) {
    const { data } = await api.get("/tasks/my", { params });
    return { tasks: data.data.tasks, meta: data.meta };
  },

  async listProjectTasks(projectId, params = {}) {
    const { data } = await api.get(`/projects/${projectId}/tasks`, { params });
    return { tasks: data.data.tasks, meta: data.meta };
  },

  async getTask(taskId) {
    const { data } = await api.get(`/tasks/${taskId}`);
    return data.data.task;
  },

  async createTask(projectId, payload) {
    const { data } = await api.post(`/projects/${projectId}/tasks`, payload);
    return data.data.task;
  },

  async updateTask(taskId, payload) {
    const { data } = await api.patch(`/tasks/${taskId}`, payload);
    return data.data.task;
  },

  async updateTaskStatus(taskId, payload) {
    const { data } = await api.patch(`/tasks/${taskId}/status`, payload);
    return data.data.task;
  },

  async deleteTask(taskId) {
    const { data } = await api.delete(`/tasks/${taskId}`);
    return data;
  },
};
