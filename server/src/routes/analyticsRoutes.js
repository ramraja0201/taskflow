const express = require("express");
const analyticsController = require("../controllers/analyticsController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const { requireProjectRole } = require("../middleware/rbac");
const {
  analyticsQuerySchema,
  projectAnalyticsSchema,
} = require("../validators/analyticsValidator");

const router = express.Router();

router.use(requireAuth);

router.get("/overview", validate(analyticsQuerySchema), analyticsController.getOverview);
router.get(
  "/projects/:projectId",
  validate(projectAnalyticsSchema),
  requireProjectRole(),
  analyticsController.getProjectAnalytics
);

module.exports = router;
