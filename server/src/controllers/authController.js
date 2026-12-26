const authService = require("../services/authService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");
const { attachAuthCookie, clearAuthCookie } = require("../utils/jwt");

const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.registerUser(req.body);
  attachAuthCookie(res, token);

  return sendSuccess(res, {
    statusCode: 201,
    message: "Account created successfully",
    data: { user, token },
  });
});

const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginUser(req.body);
  attachAuthCookie(res, token);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Login successful",
    data: { user, token },
  });
});

const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Logged out successfully",
    data: null,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: "User profile retrieved",
    data: { user },
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Profile updated successfully",
    data: { user },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Password changed successfully",
    data: null,
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
};
