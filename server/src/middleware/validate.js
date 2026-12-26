const { ZodError } = require("zod");
const ApiError = require("../utils/ApiError");

// Validates req.body, req.query, and/or req.params against a Zod schema
function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        const formattedErrors = err.issues.map((issue) => ({
          field: issue.path.join(".") || "input",
          message: issue.message,
        }));
        return next(new ApiError(400, "Validation failed", formattedErrors));
      }
      return next(err);
    }
  };
}

module.exports = validate;
