const { z } = require("zod");

const analyticsQuerySchema = {
  query: z.object({
    days: z.coerce
      .number()
      .int()
      .refine((v) => [7, 30, 90, 365].includes(v), {
        message: "days must be one of 7, 30, 90, or 365",
      })
      .default(30),
  }),
};

const projectAnalyticsSchema = {
  params: z.object({
    projectId: z.string().uuid("Invalid project ID"),
  }),
  query: analyticsQuerySchema.query,
};

module.exports = { analyticsQuerySchema, projectAnalyticsSchema };
