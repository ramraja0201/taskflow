const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// Verifies the logged-in user belongs to the target project and holds one of allowedRoles.
// Attaches req.membership so controllers/services can inspect the user's project role.
function requireProjectRole(allowedRoles = [], paramName = "projectId") {
  return asyncHandler(async (req, _res, next) => {
    const projectId = req.params[paramName];

    if (!projectId) {
      throw new ApiError(400, "Project ID is required.");
    }

    const membership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: req.user.id,
        },
      },
      include: {
        project: {
          select: { id: true, name: true, ownerId: true, isArchived: true },
        },
      },
    });

    if (!membership) {
      throw new ApiError(403, "You do not have access to this project.");
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
      throw new ApiError(403, "You do not have permission to perform this action.");
    }

    req.membership = membership;
    next();
  });
}

module.exports = { requireProjectRole };
