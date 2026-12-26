const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { AUTH_COOKIE_NAME, verifyToken, publicUserSelect } = require("../utils/jwt");

function extractToken(req) {
  // Prefer explicit Authorization: Bearer header for API clients / multi-user testing
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  // Use httpOnly cookie for browser sessions
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }

  return null;
}

const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired session. Please log in again.");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: publicUserSelect,
  });

  if (!user) {
    throw new ApiError(401, "Account no longer exists.");
  }

  req.user = user;
  next();
});

module.exports = { requireAuth, extractToken };
