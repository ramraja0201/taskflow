const { z } = require("zod");

const listNotificationsSchema = {
  query: z.object({
    unreadOnly: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => val === "true"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

const notificationIdParams = {
  params: z.object({
    id: z.string().uuid("Invalid notification ID"),
  }),
};

module.exports = { listNotificationsSchema, notificationIdParams };
