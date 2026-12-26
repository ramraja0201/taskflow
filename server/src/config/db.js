const { PrismaClient } = require("@prisma/client");
const { env } = require("./env");

// Reuse a single PrismaClient instance during development reloads
const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__taskflowPrisma ||
  new PrismaClient({
    log: env.isProduction ? ["error"] : ["warn", "error"],
  });

if (!env.isProduction) {
  globalForPrisma.__taskflowPrisma = prisma;
}

module.exports = prisma;
