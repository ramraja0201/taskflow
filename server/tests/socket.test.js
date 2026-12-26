const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createRequire } = require("node:module");

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/taskflow";
process.env.JWT_SECRET = "socket-test-secret-must-be-at-least-32-chars!!";
process.env.CLIENT_URL = "http://localhost:5173";

const users = new Map([
  ["user-a", { id: "user-a", name: "Alice", email: "alice@test.dev" }],
  ["user-b", { id: "user-b", name: "Bob", email: "bob@test.dev" }],
  ["user-outsider", { id: "user-outsider", name: "Eve", email: "eve@test.dev" }],
]);

const memberships = new Set(["proj-1:user-a", "proj-1:user-b"]);

const prismaMock = {
  user: {
    findUnique: async ({ where }) => users.get(where.id) || null,
  },
  projectMember: {
    findUnique: async ({ where }) => {
      const key = `${where.projectId_userId.projectId}:${where.projectId_userId.userId}`;
      return memberships.has(key) ? { id: key } : null;
    },
  },
};

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: prismaMock };

const { signToken } = require("../src/utils/jwt");
const { initSocket } = require("../src/config/socket");
const { emitEvent } = require("../src/services/activityService");

// Resolve socket.io-client from client/node_modules so we do not duplicate dependencies
const clientRequire = createRequire(
  require("node:path").join(__dirname, "../../client/package.json")
);
const { io: ioClient } = clientRequire("socket.io-client");

describe("Socket.IO Real-Time Auth, Rooms & Multi-Session Broadcasts", () => {
  let server;
  let io;
  let url;
  const sockets = [];

  before(async () => {
    server = http.createServer();
    io = initSocket(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    sockets.forEach((s) => s.disconnect());
    io?.close();
    server?.close();
  });

  const connect = (token) =>
    new Promise((resolve, reject) => {
      const s = ioClient(url, {
        auth: token ? { token } : undefined,
        transports: ["websocket"],
        reconnection: false,
      });
      sockets.push(s);
      s.once("connect", () => resolve(s));
      s.once("connect_error", reject);
    });

  it("rejects unauthenticated and invalid-token socket connections", async () => {
    await assert.rejects(() => connect(null), /Authentication required/);
    await assert.rejects(() => connect("not-a-jwt"), /Invalid or expired/);
  });

  it("authorizes project members, blocks outsiders, and delivers live events between 2 sessions", async () => {
    const alice = await connect(signToken({ sub: "user-a", email: "alice@test.dev" }));
    const bob = await connect(signToken({ sub: "user-b", email: "bob@test.dev" }));
    const eve = await connect(signToken({ sub: "user-outsider", email: "eve@test.dev" }));

    const aliceJoin = await new Promise((res) => alice.emit("project:join", "proj-1", res));
    const bobJoin = await new Promise((res) => bob.emit("project:join", "proj-1", res));
    const eveJoin = await new Promise((res) => eve.emit("project:join", "proj-1", res));

    assert.equal(aliceJoin.ok, true);
    assert.equal(bobJoin.ok, true);
    assert.equal(eveJoin.ok, false);

    // Project broadcast reaches Bob (authorized) but NOT Eve (unauthorized)
    let eveReceived = false;
    eve.once("task:moved", () => {
      eveReceived = true;
    });

    const bobReceived = new Promise((resolve) => bob.once("task:moved", resolve));
    emitEvent("project:proj-1", "task:moved", { id: "t1", status: "IN_REVIEW" });

    const payload = await bobReceived;
    await new Promise((r) => setTimeout(r, 80));

    assert.equal(payload.id, "t1");
    assert.equal(payload.status, "IN_REVIEW");
    assert.equal(eveReceived, false);

    // Private notification reaches Bob only
    let aliceGotBobNotif = false;
    alice.once("notification:new", () => {
      aliceGotBobNotif = true;
    });
    const bobNotif = new Promise((resolve) => bob.once("notification:new", resolve));
    emitEvent("user:user-b", "notification:new", { title: "New task assigned" });

    const notif = await bobNotif;
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(notif.title, "New task assigned");
    assert.equal(aliceGotBobNotif, false);
  });
});
