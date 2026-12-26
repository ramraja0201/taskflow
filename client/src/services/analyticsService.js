import api from "./api";

export const analyticsService = {
  async getOverview(days = 30) {
    const { data } = await api.get("/analytics/overview", { params: { days } });
    return data.data;
  },

  async getProjectAnalytics(projectId, days = 30) {
    const { data } = await api.get(`/analytics/projects/${projectId}`, { params: { days } });
    return data.data;
  },
};
