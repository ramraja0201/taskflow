import api from "./api";

export const projectService = {
  async listProjects(params = {}) {
    const { data } = await api.get("/projects", { params });
    return { projects: data.data.projects, meta: data.meta };
  },

  async createProject(payload) {
    const { data } = await api.post("/projects", payload);
    return data.data.project;
  },

  async getProject(projectId) {
    const { data } = await api.get(`/projects/${projectId}`);
    return data.data.project;
  },

  async updateProject(projectId, payload) {
    const { data } = await api.patch(`/projects/${projectId}`, payload);
    return data.data.project;
  },

  async archiveProject(projectId, isArchived) {
    const { data } = await api.patch(`/projects/${projectId}/archive`, { isArchived });
    return data.data.project;
  },

  async deleteProject(projectId) {
    const { data } = await api.delete(`/projects/${projectId}`);
    return data;
  },

  async listMembers(projectId) {
    const { data } = await api.get(`/projects/${projectId}/members`);
    return data.data.members;
  },

  async addMember(projectId, payload) {
    const { data } = await api.post(`/projects/${projectId}/members`, payload);
    return data.data.member;
  },

  async updateMember(projectId, memberId, payload) {
    const { data } = await api.patch(`/projects/${projectId}/members/${memberId}`, payload);
    return data.data.member;
  },

  async removeMember(projectId, memberId) {
    const { data } = await api.delete(`/projects/${projectId}/members/${memberId}`);
    return data;
  },

  async getActivity(projectId, params = {}) {
    const { data } = await api.get(`/projects/${projectId}/activity`, { params });
    return { activity: data.data.activity, meta: data.meta };
  },
};
