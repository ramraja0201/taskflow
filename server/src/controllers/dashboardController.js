const dashboardService = require("../services/dashboardService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Dashboard summary retrieved successfully",
    data: summary,
  });
});

module.exports = { getSummary };
