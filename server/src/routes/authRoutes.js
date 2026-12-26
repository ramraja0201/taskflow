const express = require("express");
const authController = require("../controllers/authController");
const validate = require("../middleware/validate");
const { requireAuth } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} = require("../validators/authValidator");

const router = express.Router();

// Public authentication endpoints (rate-limited)
router.post("/register", authLimiter, validate(registerSchema), authController.register);
router.post("/login", authLimiter, validate(loginSchema), authController.login);

// Logout clears auth cookie even if the session token has already expired
router.post("/logout", authController.logout);

// Protected session & profile endpoints
router.get("/me", requireAuth, authController.getMe);
router.patch("/me", requireAuth, validate(updateProfileSchema), authController.updateMe);
router.patch(
  "/change-password",
  requireAuth,
  authLimiter,
  validate(changePasswordSchema),
  authController.changePassword
);

module.exports = router;
