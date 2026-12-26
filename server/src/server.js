const http = require("http");
const { env, validateEnv } = require("./config/env");
const prisma = require("./config/db");
const { initSocket } = require("./config/socket");
const app = require("./app");

validateEnv();

const server = http.createServer(app);
const io = initSocket(server);

async function startServer() {
  try {
    await prisma.$connect();
    console.log("Connected to PostgreSQL via Prisma.");

    server.listen(env.port, () => {
      console.log(`TaskFlow API + Socket.IO running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error("Failed to start TaskFlow server:", err);
    await prisma.$disconnect();
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  io.close();
  server.close(async () => {
    await prisma.$disconnect();
    console.log("Server and database connections closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
