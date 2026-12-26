const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/taskflow";
process.env.JWT_SECRET = "integration-test-secret-must-be-at-least-32-chars!";
process.env.JWT_EXPIRES_IN = "7d";
process.env.CLIENT_URL = "http://localhost:5173";

// Build a clean in-memory Prisma store so all Express routes, middleware,
// validators, services, RBAC guards, and Socket.IO emitters execute end-to-end
// without requiring an external PostgreSQL server during CI/offline runs.
const store = {
  users: [],
  projects: [],
  projectMembers: [],
  tasks: [],
  comments: [],
  notifications: [],
  activityLogs: [],
};

const uuid = () => crypto.randomUUID();
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const pick = (obj, select) => {
  if (!obj) return null;
  if (!select) return clone(obj);
  const out = {};
  for (const [k, v] of Object.entries(select)) {
    if (v === true) out[k] = obj[k];
  }
  return out;
};

const matchWhere = (row, where = {}) => {
  if (!where) return true;
  for (const [key, val] of Object.entries(where)) {
    if (val === undefined) continue;
    if (key === "AND") {
      if (!val.every((c) => matchWhere(row, c))) return false;
      continue;
    }
    if (key === "OR") {
      if (!val.some((c) => matchWhere(row, c))) return false;
      continue;
    }
    if (key === "projectId_userId") {
      if (row.projectId !== val.projectId || row.userId !== val.userId) return false;
      continue;
    }
    if (key === "members" && val.some) {
      const ok = store.projectMembers.some(
        (m) => m.projectId === row.id && matchWhere(m, val.some)
      );
      if (!ok) return false;
      continue;
    }
    if (key === "project" && val && typeof val === "object") {
      const proj = store.projects.find((p) => p.id === row.projectId);
      if (!proj || !matchWhere(proj, val)) return false;
      continue;
    }
    if (val && typeof val === "object" && !(val instanceof Date)) {
      if ("in" in val && !val.in.includes(row[key])) return false;
      if ("not" in val && row[key] === val.not) return false;
      if ("lt" in val && (!row[key] || new Date(row[key]) >= new Date(val.lt))) return false;
      if ("lte" in val && (!row[key] || new Date(row[key]) > new Date(val.lte))) return false;
      if ("gte" in val && (!row[key] || new Date(row[key]) < new Date(val.gte))) return false;
      if ("contains" in val) {
        const hay = String(row[key] || "").toLowerCase();
        if (!hay.includes(String(val.contains).toLowerCase())) return false;
      }
      continue;
    }
    if (row[key] !== val) return false;
  }
  return true;
};

const hydrateTask = (task, include) => {
  if (!task) return null;
  const out = clone(task);
  if (include?.assignee) {
    out.assignee = pick(store.users.find((u) => u.id === task.assigneeId), include.assignee.select);
  }
  if (include?.createdBy) {
    out.createdBy = pick(
      store.users.find((u) => u.id === task.createdById),
      include.createdBy.select
    );
  }
  if (include?.project) {
    out.project = pick(
      store.projects.find((p) => p.id === task.projectId),
      include.project.select
    );
  }
  if (include?._count?.select?.comments) {
    out._count = { comments: store.comments.filter((c) => c.taskId === task.id).length };
  }
  return out;
};

const hydrateProject = (proj, include) => {
  if (!proj) return null;
  const out = clone(proj);
  if (include?.owner) {
    out.owner = pick(store.users.find((u) => u.id === proj.ownerId), include.owner.select);
  }
  if (include?.members) {
    out.members = store.projectMembers
      .filter((m) => m.projectId === proj.id)
      .map((m) => ({
        ...clone(m),
        user: pick(store.users.find((u) => u.id === m.userId), include.members.include?.user?.select),
      }));
  }
  if (include?.tasks) {
    out.tasks = store.tasks
      .filter((t) => t.projectId === proj.id)
      .map((t) => {
        const res = include.tasks.select ? pick(t, include.tasks.select) : clone(t);
        if (include.tasks.select?.assignee) {
          res.assignee = pick(
            store.users.find((u) => u.id === t.assigneeId),
            include.tasks.select.assignee.select
          );
        }
        return res;
      });
  }
  return out;
};

const prismaMock = {
  $transaction: async (fn) => fn(prismaMock),
  $connect: async () => {},
  $disconnect: async () => {},
  user: {
    findUnique: async ({ where, select }) => {
      const u = store.users.find((x) =>
        where.id ? x.id === where.id : x.email === where.email
      );
      return pick(u, select);
    },
    create: async ({ data, select }) => {
      const u = {
        id: uuid(),
        avatarUrl: null,
        jobTitle: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      store.users.push(u);
      return pick(u, select);
    },
    update: async ({ where, data, select }) => {
      const idx = store.users.findIndex((x) => x.id === where.id);
      store.users[idx] = { ...store.users[idx], ...data, updatedAt: new Date() };
      return pick(store.users[idx], select);
    },
  },
  project: {
    findUnique: async ({ where, include, select }) => {
      const p = store.projects.find((x) => x.id === where.id);
      if (!p) return null;
      return include ? hydrateProject(p, include) : pick(p, select);
    },
    findMany: async ({ where, include, skip = 0, take }) => {
      const rows = store.projects.filter((p) => matchWhere(p, where));
      const slice = take ? rows.slice(skip, skip + take) : rows.slice(skip);
      return slice.map((p) => (include ? hydrateProject(p, include) : clone(p)));
    },
    count: async ({ where }) => store.projects.filter((p) => matchWhere(p, where)).length,
    create: async ({ data, include }) => {
      const { members, ...fields } = data;
      const p = {
        id: uuid(),
        description: null,
        status: "PLANNING",
        deadline: null,
        isArchived: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...fields,
      };
      store.projects.push(p);
      if (members?.create) {
        const list = Array.isArray(members.create) ? members.create : [members.create];
        list.forEach((m) =>
          store.projectMembers.push({
            id: uuid(),
            projectId: p.id,
            responsibility: null,
            joinedAt: new Date(),
            ...m,
          })
        );
      }
      return hydrateProject(p, include);
    },
    update: async ({ where, data, include }) => {
      const idx = store.projects.findIndex((p) => p.id === where.id);
      store.projects[idx] = { ...store.projects[idx], ...data, updatedAt: new Date() };
      return include ? hydrateProject(store.projects[idx], include) : clone(store.projects[idx]);
    },
    delete: async ({ where }) => {
      store.projects = store.projects.filter((p) => p.id !== where.id);
      store.projectMembers = store.projectMembers.filter((m) => m.projectId !== where.id);
      store.tasks = store.tasks.filter((t) => t.projectId !== where.id);
    },
  },
  projectMember: {
    findUnique: async ({ where, include }) => {
      const m = store.projectMembers.find((x) => matchWhere(x, where));
      if (!m) return null;
      const out = clone(m);
      if (include?.project) {
        out.project = pick(
          store.projects.find((p) => p.id === m.projectId),
          include.project.select
        );
      }
      if (include?.user) {
        out.user = pick(store.users.find((u) => u.id === m.userId), include.user.select);
      }
      return out;
    },
    findFirst: async ({ where, include }) => {
      const m = store.projectMembers.find((x) => matchWhere(x, where));
      if (!m) return null;
      const out = clone(m);
      if (include?.user) {
        out.user = pick(store.users.find((u) => u.id === m.userId), include.user.select);
      }
      if (include?.project) {
        out.project = pick(
          store.projects.find((p) => p.id === m.projectId),
          include.project.select
        );
      }
      return out;
    },
    findMany: async ({ where, include, select }) => {
      const rows = store.projectMembers.filter((m) => matchWhere(m, where));
      return rows.map((m) => {
        if (select) return pick(m, select);
        const out = clone(m);
        if (include?.user) {
          out.user = pick(store.users.find((u) => u.id === m.userId), include.user.select);
        }
        return out;
      });
    },
    count: async ({ where }) => store.projectMembers.filter((m) => matchWhere(m, where)).length,
    create: async ({ data, include }) => {
      const m = { id: uuid(), responsibility: null, joinedAt: new Date(), ...data };
      store.projectMembers.push(m);
      const out = clone(m);
      if (include?.user) {
        out.user = pick(store.users.find((u) => u.id === m.userId), include.user.select);
      }
      return out;
    },
    update: async ({ where, data, include }) => {
      const idx = store.projectMembers.findIndex((m) => m.id === where.id);
      store.projectMembers[idx] = { ...store.projectMembers[idx], ...data };
      const out = clone(store.projectMembers[idx]);
      if (include?.user) {
        out.user = pick(store.users.find((u) => u.id === out.userId), include.user.select);
      }
      return out;
    },
    delete: async ({ where }) => {
      store.projectMembers = store.projectMembers.filter((m) => m.id !== where.id);
    },
  },
  task: {
    findUnique: async ({ where, include }) => {
      const t = store.tasks.find((x) => x.id === where.id);
      return hydrateTask(t, include);
    },
    findMany: async ({ where, include, select, skip = 0, take }) => {
      const rows = store.tasks
        .filter((t) => matchWhere(t, where))
        .sort((a, b) => a.position - b.position);
      const slice = take ? rows.slice(skip, skip + take) : rows.slice(skip);
      return slice.map((t) => (select ? pick(t, select) : hydrateTask(t, include)));
    },
    count: async ({ where }) => store.tasks.filter((t) => matchWhere(t, where)).length,
    aggregate: async ({ where }) => {
      const rows = store.tasks.filter((t) => matchWhere(t, where));
      const max = rows.length ? Math.max(...rows.map((r) => r.position)) : null;
      return { _max: { position: max } };
    },
    create: async ({ data, include }) => {
      const t = {
        id: uuid(),
        description: null,
        dueDate: null,
        completedAt: null,
        assigneeId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      store.tasks.push(t);
      return hydrateTask(t, include);
    },
    update: async ({ where, data, include }) => {
      const idx = store.tasks.findIndex((t) => t.id === where.id);
      store.tasks[idx] = { ...store.tasks[idx], ...data, updatedAt: new Date() };
      return include ? hydrateTask(store.tasks[idx], include) : clone(store.tasks[idx]);
    },
    updateMany: async ({ where, data }) => {
      let count = 0;
      store.tasks = store.tasks.map((t) => {
        if (matchWhere(t, where)) {
          count += 1;
          return { ...t, ...data };
        }
        return t;
      });
      return { count };
    },
    delete: async ({ where }) => {
      store.tasks = store.tasks.filter((t) => t.id !== where.id);
      store.comments = store.comments.filter((c) => c.taskId !== where.id);
    },
  },
  comment: {
    findUnique: async ({ where, include }) => {
      const c = store.comments.find((x) => x.id === where.id);
      if (!c) return null;
      const out = clone(c);
      if (include?.task) {
        const t = store.tasks.find((x) => x.id === c.taskId);
        out.task = t ? clone(t) : null;
        if (out.task && include.task.select?.project) {
          out.task.project = pick(
            store.projects.find((p) => p.id === t.projectId),
            include.task.select.project.select
          );
        }
      }
      return out;
    },
    findMany: async ({ where, include }) =>
      store.comments
        .filter((c) => matchWhere(c, where))
        .map((c) => ({
          ...clone(c),
          author: include?.author
            ? pick(store.users.find((u) => u.id === c.authorId), include.author.select)
            : undefined,
        })),
    create: async ({ data, include }) => {
      const c = { id: uuid(), editedAt: null, createdAt: new Date(), updatedAt: new Date(), ...data };
      store.comments.push(c);
      return {
        ...clone(c),
        author: include?.author
          ? pick(store.users.find((u) => u.id === c.authorId), include.author.select)
          : undefined,
      };
    },
    update: async ({ where, data, include }) => {
      const idx = store.comments.findIndex((c) => c.id === where.id);
      store.comments[idx] = { ...store.comments[idx], ...data, updatedAt: new Date() };
      const out = clone(store.comments[idx]);
      if (include?.author) {
        out.author = pick(store.users.find((u) => u.id === out.authorId), include.author.select);
      }
      return out;
    },
    delete: async ({ where }) => {
      store.comments = store.comments.filter((c) => c.id !== where.id);
    },
  },
  notification: {
    findUnique: async ({ where }) => clone(store.notifications.find((n) => n.id === where.id) || null),
    findMany: async ({ where, include, skip = 0, take }) => {
      const rows = store.notifications.filter((n) => matchWhere(n, where));
      const slice = take ? rows.slice(skip, skip + take) : rows.slice(skip);
      return slice.map((n) => {
        const out = clone(n);
        if (include?.actor) out.actor = pick(store.users.find((u) => u.id === n.actorId), include.actor.select);
        if (include?.project) out.project = pick(store.projects.find((p) => p.id === n.projectId), include.project.select);
        if (include?.task) out.task = pick(store.tasks.find((t) => t.id === n.taskId), include.task.select);
        return out;
      });
    },
    count: async ({ where }) => store.notifications.filter((n) => matchWhere(n, where)).length,
    create: async ({ data }) => {
      const n = { id: uuid(), isRead: false, createdAt: new Date(), ...data };
      store.notifications.push(n);
      return clone(n);
    },
    update: async ({ where, data }) => {
      const idx = store.notifications.findIndex((n) => n.id === where.id);
      store.notifications[idx] = { ...store.notifications[idx], ...data };
      return clone(store.notifications[idx]);
    },
    updateMany: async ({ where, data }) => {
      let count = 0;
      store.notifications = store.notifications.map((n) => {
        if (matchWhere(n, where)) {
          count += 1;
          return { ...n, ...data };
        }
        return n;
      });
      return { count };
    },
    delete: async ({ where }) => {
      store.notifications = store.notifications.filter((n) => n.id !== where.id);
    },
  },
  activityLog: {
    findMany: async ({ where, include, skip = 0, take }) => {
      const rows = store.activityLogs.filter((a) => matchWhere(a, where));
      const slice = take ? rows.slice(skip, skip + take) : rows.slice(skip);
      return slice.map((a) => {
        const out = clone(a);
        if (include?.user) out.user = pick(store.users.find((u) => u.id === a.userId), include.user.select);
        if (include?.project) out.project = pick(store.projects.find((p) => p.id === a.projectId), include.project.select);
        if (include?.task) out.task = pick(store.tasks.find((t) => t.id === a.taskId), include.task.select);
        return out;
      });
    },
    count: async ({ where }) => store.activityLogs.filter((a) => matchWhere(a, where)).length,
    create: async ({ data }) => {
      const a = { id: uuid(), createdAt: new Date(), ...data };
      store.activityLogs.push(a);
      return clone(a);
    },
  },
};

// Swap db singleton in require cache BEFORE loading app
const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: prismaMock };

const app = require("../src/app");

let server;
let baseUrl;

async function api(method, path, { token, body, rawBody } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json, setCookie: res.headers.get("set-cookie") };
}

describe("TaskFlow Backend API Integration Tests (in-memory Prisma stub)", () => {
  const state = {};

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  });

  after(() => {
    server?.close();
  });

  it("health check returns 200 ok", async () => {
    const r = await api("GET", "/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.success, true);
  });

  it("registers admin, dev, viewer, and outsider users securely", async () => {
    for (const [key, name, email] of [
      ["admin", "Admin User", "admin@test.dev"],
      ["dev", "Dev User", "dev@test.dev"],
      ["viewer", "Viewer User", "viewer@test.dev"],
      ["outsider", "Outsider", "outsider@test.dev"],
    ]) {
      const r = await api("POST", "/auth/register", {
        body: { name, email, password: "Password123!" },
      });
      assert.equal(r.status, 201);
      assert.equal(r.json.data.user.passwordHash, undefined);
      assert.ok(r.setCookie?.includes("taskflow_token="));
      state[key] = { token: r.json.data.token, user: r.json.data.user };
    }
  });

  it("rejects duplicate email, invalid login, and XSS avatarUrl", async () => {
    const dup = await api("POST", "/auth/register", {
      body: { name: "Dup", email: "admin@test.dev", password: "Password123!" },
    });
    assert.equal(dup.status, 409);

    const badLogin = await api("POST", "/auth/login", {
      body: { email: "admin@test.dev", password: "WrongPassword1!" },
    });
    assert.equal(badLogin.status, 401);

    const xss = await api("PATCH", "/auth/me", {
      token: state.admin.token,
      body: { avatarUrl: "javascript:alert(1)" },
    });
    assert.equal(xss.status, 400);

    const badJson = await api("POST", "/auth/login", { rawBody: "{broken" });
    assert.equal(badJson.status, 400);
  });

  it("logout works without a token (clears stale cookies)", async () => {
    const r = await api("POST", "/auth/logout");
    assert.equal(r.status, 200);
    assert.equal(r.json.success, true);
  });

  it("creates project, adds dev & viewer, and blocks outsider (IDOR)", async () => {
    const p = await api("POST", "/projects", {
      token: state.admin.token,
      body: { name: "Core Platform", status: "ACTIVE" },
    });
    assert.equal(p.status, 201);
    state.projectId = p.json.data.project.id;

    // Add dev and viewer
    const addDev = await api("POST", `/projects/${state.projectId}/members`, {
      token: state.admin.token,
      body: { email: "dev@test.dev", role: "DEVELOPER" },
    });
    assert.equal(addDev.status, 201);
    state.devMemberId = addDev.json.data.member.id;

    const addViewer = await api("POST", `/projects/${state.projectId}/members`, {
      token: state.admin.token,
      body: { email: "viewer@test.dev", role: "VIEWER" },
    });
    assert.equal(addViewer.status, 201);

    // Outsider cannot read project
    const forbidden = await api("GET", `/projects/${state.projectId}`, {
      token: state.outsider.token,
    });
    assert.equal(forbidden.status, 403);

    // Cannot archive via PATCH status bypass
    const badPatch = await api("PATCH", `/projects/${state.projectId}`, {
      token: state.admin.token,
      body: { status: "ARCHIVED" },
    });
    assert.equal(badPatch.status, 400);
  });

  it("enforces task RBAC, Kanban status updates, overdue filters, and analytics", async () => {
    // Viewer cannot create task
    const vCreate = await api("POST", `/projects/${state.projectId}/tasks`, {
      token: state.viewer.token,
      body: { title: "Blocked task" },
    });
    assert.equal(vCreate.status, 403);

    // Admin creates assigned urgent overdue task + completed task
    const t1 = await api("POST", `/projects/${state.projectId}/tasks`, {
      token: state.admin.token,
      body: {
        title: "Fix urgent bug",
        priority: "URGENT",
        status: "IN_PROGRESS",
        assigneeId: state.dev.user.id,
        dueDate: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    });
    assert.equal(t1.status, 201);
    state.taskId = t1.json.data.task.id;

    const t2 = await api("POST", `/projects/${state.projectId}/tasks`, {
      token: state.admin.token,
      body: { title: "Ship schema", priority: "LOW", status: "COMPLETED" },
    });
    assert.equal(t2.status, 201);

    // Dev can move own assigned task to COMPLETED via Kanban endpoint
    const moved = await api("PATCH", `/tasks/${state.taskId}/status`, {
      token: state.dev.token,
      body: { status: "IN_REVIEW", position: 0 },
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.json.data.task.status, "IN_REVIEW");

    // Overdue + explicit status filter works together
    const filtered = await api(
      "GET",
      `/projects/${state.projectId}/tasks?status=IN_REVIEW&overdue=true`,
      { token: state.admin.token }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.json.data.tasks.length, 1);

    // Priority sort returns URGENT before LOW
    const sorted = await api(
      "GET",
      `/projects/${state.projectId}/tasks?sort=priority_desc&limit=1`,
      { token: state.admin.token }
    );
    assert.equal(sorted.json.data.tasks[0].priority, "URGENT");

    // Analytics reflects real data & date range filter
    const ws = await api("GET", "/analytics/overview?days=7", { token: state.admin.token });
    assert.equal(ws.status, 200);
    assert.equal(ws.json.data.overview.totalTasks, 2);
    assert.equal(ws.json.data.overview.completedTasks, 1);
    assert.equal(ws.json.data.overview.overdueTasks, 1);
    assert.equal(ws.json.data.completionTrends.length, 7);

    // Bad days param rejected
    const badDays = await api("GET", "/analytics/overview?days=13", { token: state.admin.token });
    assert.equal(badDays.status, 400);
  });

  it("enforces comment permissions and blocks removed members", async () => {
    // Viewer cannot comment
    const vc = await api("POST", `/tasks/${state.taskId}/comments`, {
      token: state.viewer.token,
      body: { content: "Sneaky" },
    });
    assert.equal(vc.status, 403);

    // Dev creates and edits own comment
    const c = await api("POST", `/tasks/${state.taskId}/comments`, {
      token: state.dev.token,
      body: { content: "Working on it" },
    });
    assert.equal(c.status, 201);
    const commentId = c.json.data.comment.id;

    const edited = await api("PATCH", `/comments/${commentId}`, {
      token: state.dev.token,
      body: { content: "Almost done" },
    });
    assert.equal(edited.status, 200);
    assert.ok(edited.json.data.comment.editedAt);

    // Remove dev from project -> dev can no longer edit their old comment!
    const rem = await api("DELETE", `/projects/${state.projectId}/members/${state.devMemberId}`, {
      token: state.admin.token,
    });
    assert.equal(rem.status, 200);

    const afterRemove = await api("PATCH", `/comments/${commentId}`, {
      token: state.dev.token,
      body: { content: "Hacked after removal" },
    });
    assert.equal(afterRemove.status, 403);
  });

  it("enforces notification isolation and archived project read-only guard", async () => {
    const devNotifs = await api("GET", "/notifications", { token: state.dev.token });
    assert.equal(devNotifs.status, 200);
    assert.ok(devNotifs.json.data.notifications.length >= 1);
    const nid = devNotifs.json.data.notifications[0].id;

    // Outsider cannot mark dev's notification as read
    const idor = await api("PATCH", `/notifications/${nid}/read`, {
      token: state.outsider.token,
    });
    assert.equal(idor.status, 403);

    // Archive project -> tasks cannot be created until restored
    const arch = await api("PATCH", `/projects/${state.projectId}/archive`, {
      token: state.admin.token,
      body: { isArchived: true },
    });
    assert.equal(arch.status, 200);

    const blocked = await api("POST", `/projects/${state.projectId}/tasks`, {
      token: state.admin.token,
      body: { title: "Should fail on archived project" },
    });
    assert.equal(blocked.status, 400);
  });
});
