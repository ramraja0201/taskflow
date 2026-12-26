const { Server } = require("socket.io");
const { env } = require("./env");
const prisma = require("./db");
const { AUTH_COOKIE_NAME, verifyToken } = require("../utils/jwt");
const { setRealtimeEmitter } = require("../services/activityService");

function parseCookieHeader(cookieHeader = "") {
  const cookies = {};
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  });
  return cookies;
}

function extractSocketToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken && typeof authToken === "string") {
    return authToken;
  }

  const headerAuth = socket.handshake.headers?.authorization;
  if (headerAuth && headerAuth.startsWith("Bearer ")) {
    return headerAuth.slice(7).trim();
  }

  const cookies = parseCookieHeader(socket.handshake.headers?.cookie);
  return cookies[AUTH_COOKIE_NAME] || null;
}

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrls,
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  // Authenticate every WebSocket connection using the same JWT as REST endpoints
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = verifyToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: { id: true, name: true, email: true },
      });

      if (!user) {
        return next(new Error("Account not found"));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);

    // Join a project room only after verifying project membership (prevents cross-project snooping)
    socket.on("project:join", async (projectId, callback) => {
      try {
        if (!projectId || typeof projectId !== "string") {
          return callback?.({ ok: false, error: "Invalid project ID" });
        }

        const membership = await prisma.projectMember.findUnique({
          where: {
            projectId_userId: { projectId, userId: socket.user.id },
          },
          select: { id: true },
        });

        if (!membership) {
          return callback?.({ ok: false, error: "Access denied" });
        }

        socket.join(`project:${projectId}`);
        return callback?.({ ok: true });
      } catch {
        return callback?.({ ok: false, error: "Failed to join project room" });
      }
    });

    socket.on("project:leave", (projectId) => {
      if (projectId && typeof projectId === "string") {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  // Connect existing service-layer emitEvent calls to Socket.IO
  setRealtimeEmitter((room, event, payload) => {
    io.to(room).emit(event, payload);
  });

  return io;
}

module.exports = { initSocket };
