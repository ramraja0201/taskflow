const { env } = require("./env");

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (Postman, curl, server-to-server health checks)
    if (!origin) return callback(null, true);

    if (env.clientUrls.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

module.exports = { corsOptions };
