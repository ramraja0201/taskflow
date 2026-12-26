const analyticsService = require("../services/analyticsService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getOverview = asyncHandler(async (req, res) => {
  const analytics = await analyticsService.getWorkspaceAnalytics(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Workspace analytics retrieved successfully",
    data: analytics,
  });
});

const getProjectAnalytics = asyncHandler(async (req, res) => {
  const analytics = await analyticsService.getProjectAnalytics(req.params.projectId, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Project analytics retrieved successfully",
    data: analytics,
  });
});

module.exports = { getOverview, getProjectAnalytics };
