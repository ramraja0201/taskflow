const { Prisma } = require("@prisma/client");
const { ZodError } = require("zod");
const { env } = require("../config/env");
const { sendError } = require("../utils/apiResponse");

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";
  let errors = err.errors || null;

  // Handle malformed JSON request bodies from express.json()
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON payload in request body.";
    errors = null;
  }

  // Handle payload too large errors
  if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload is too large.";
    errors = null;
  }

  // Handle Zod validation errors if thrown outside validate middleware
  if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    errors = err.issues.map((issue) => ({
      field: issue.path.join(".") || "input",
      message: issue.message,
    }));
  }

  // Handle common Prisma database errors with user-friendly messages
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      statusCode = 409;
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "field";
      message = `A record with that ${target} already exists.`;
    } else if (err.code === "P2025") {
      statusCode = 404;
      message = "The requested resource was not found.";
    } else if (err.code === "P2003") {
      statusCode = 400;
      message = "Invalid reference to a related resource.";
    }
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    statusCode = 503;
    message = "Database connection is currently unavailable.";
    errors = null;
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = "Invalid query or data format.";
    errors = null;
  }

  // Handle CORS rejection cleanly
  if (err.message && err.message.includes("not allowed by CORS")) {
    statusCode = 403;
  }

  // Hide unexpected internal error details in production
  if (statusCode === 500 && env.isProduction) {
    message = "An unexpected server error occurred.";
    errors = null;
  }

  if (!env.isProduction && statusCode === 500) {
    console.error("[TaskFlow Error]", err);
  }

  return sendError(res, { statusCode, message, errors });
}

module.exports = { notFoundHandler, errorHandler };
