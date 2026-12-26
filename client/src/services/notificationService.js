import api from "./api";

export const notificationService = {
  async listNotifications(params = {}) {
    const { data } = await api.get("/notifications", { params });
    return {
      notifications: data.data.notifications,
      unreadCount: data.data.unreadCount,
      meta: data.meta,
    };
  },

  async markAsRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data.notification;
  },

  async markAllAsRead() {
    const { data } = await api.patch("/notifications/read-all");
    return data.data;
  },

  async deleteNotification(id) {
    const { data } = await api.delete(`/notifications/${id}`);
    return data;
  },
};
