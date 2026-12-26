const notificationService = require("../services/notificationService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listNotifications = asyncHandler(async (req, res) => {
  const { items, unreadCount, meta } = await notificationService.listNotifications(
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Notifications retrieved successfully",
    data: { notifications: items, unreadCount },
    meta,
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Notification marked as read",
    data: { notification },
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllAsRead(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "All notifications marked as read",
    data: result,
  });
});

const deleteNotification = asyncHandler(async (req, res) => {
  await notificationService.deleteNotification(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Notification deleted successfully",
    data: null,
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
