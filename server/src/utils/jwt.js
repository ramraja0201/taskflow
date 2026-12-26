const jwt = require("jsonwebtoken");
const { env } = require("../config/env");

const AUTH_COOKIE_NAME = "taskflow_token";

// Never expose passwordHash in API responses
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  jobTitle: true,
  createdAt: true,
  updatedAt: true,
};

function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    // Cross-site cookies (Vercel frontend -> Render backend) need SameSite=None over HTTPS
    sameSite: env.isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/",
  };
}

function attachAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? "none" : "lax",
    path: "/",
  });
}

module.exports = {
  AUTH_COOKIE_NAME,
  publicUserSelect,
  signToken,
  verifyToken,
  attachAuthCookie,
  clearAuthCookie,
};
