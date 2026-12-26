const express = require("express");
const notificationController = require("../controllers/notificationController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const {
  listNotificationsSchema,
  notificationIdParams,
} = require("../validators/notificationValidator");

const router = express.Router();

router.use(requireAuth);

router.get("/", validate(listNotificationsSchema), notificationController.listNotifications);
router.patch("/read-all", notificationController.markAllAsRead);
router.patch("/:id/read", validate(notificationIdParams), notificationController.markAsRead);
router.delete("/:id", validate(notificationIdParams), notificationController.deleteNotification);

module.exports = router;
