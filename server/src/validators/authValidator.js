const { z } = require("zod");

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .max(72, "Password must be at most 72 characters long")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one number");

const registerSchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be at most 100 characters"),
    email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(255),
    password: passwordSchema,
    jobTitle: z.string().trim().max(100, "Job title must be at most 100 characters").optional(),
  }),
};

const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
    password: z.string().min(1, "Password is required"),
  }),
};

const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
      jobTitle: z.string().trim().max(100).nullable().optional(),
      avatarUrl: z
        .string()
        .trim()
        .url("Avatar URL must be a valid URL")
        .max(500)
        .refine(
          (val) => {
            try {
              const parsed = new URL(val);
              return parsed.protocol === "http:" || parsed.protocol === "https:";
            } catch {
              return false;
            }
          },
          { message: "Avatar URL must use http:// or https://" }
        )
        .nullable()
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Provide at least one field to update",
    }),
};

const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1, "Current password is required"),
      newPassword: passwordSchema,
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: "New password must be different from the current password",
      path: ["newPassword"],
    }),
};

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
};
