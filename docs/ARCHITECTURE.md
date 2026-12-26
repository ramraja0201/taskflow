# TaskFlow Architecture Documentation

## Layered Backend Separation

Every backend feature follows a strict 4-layer flow:

1. **Routes** (`src/routes/`) — Define paths, attach rate limits, Zod validation, `requireAuth`, and `requireProjectRole`.
2. **Controllers** (`src/controllers/`) — Thin HTTP adapters that read validated inputs, call services, and emit uniform responses.
3. **Services** (`src/services/`) — Business rules, ownership checks, archived-project write guards, Prisma transactions, activity logging, and Socket.IO broadcasts.
4. **Database** (`src/config/db.js`, `prisma/schema.prisma`) — Singleton Prisma client connected to PostgreSQL.

## RBAC Permission Matrix (Project-Scoped)

| Capability | ADMIN | PROJECT_MANAGER | DEVELOPER | VIEWER |
| --- | :---: | :---: | :---: | :---: |
| Read project, tasks, comments, analytics, activity | Yes | Yes | Yes | Yes |
| Edit project details / status / deadline | Yes | Yes | No | No |
| Archive / restore / delete project | Yes | No | No | No |
| Manage non-Admin members & roles | Yes | Yes | No | No |
| Assign or modify Admin roles | Yes | No | No | No |
| Create tasks | Yes | Yes | Yes | No |
| Edit / move any task | Yes | Yes | No | No |
| Edit / move own assigned or created tasks | Yes | Yes | Yes | No |
| Reassign or delete tasks | Yes | Yes | No | No |
| Post comments | Yes | Yes | Yes | No |
| Edit own comments | Yes | Yes | Yes | No |
| Delete others' comments | Yes | Yes | No | No |

## Security Controls

- **Password storage:** `bcryptjs` with cost factor 10; `passwordHash` excluded via `publicUserSelect`.
- **IDOR prevention:** Every project/task/comment/notification/analytics request verifies membership or ownership in the backend before reading or mutating records.
- **XSS defense:** `avatarUrl` restricted to `http://` and `https://` protocols (rejects `javascript:` / `data:` URIs).
- **Brute-force protection:** `express-rate-limit` on `/auth/register`, `/auth/login`, `/auth/change-password`, plus a global API limiter.
- **Socket.IO authorization:** Handshake verifies JWT and `project:join` checks `ProjectMember` in PostgreSQL before adding the socket to `project:<projectId>`.
- **Cookie security:** `httpOnly: true`, `secure: true` and `sameSite: "none"` in production (required for cross-origin Vercel → Render cookies), `sameSite: "lax"` in development.
- **Safe errors:** Production responses hide internal stack traces; malformed JSON returns `400`, Prisma conflicts return `409`, missing rows return `404`, and DB init errors return `503`.

## Key Interview Talking Points

1. **Why project-scoped RBAC instead of one global role?** A single user can be an `ADMIN` on one project and a `VIEWER` on another, mirroring real tools like Linear and Jira.
2. **Why compute completion % and analytics dynamically?** Storing derived counts on `Project` risks stale data under concurrent task moves or deletes; computing from `Task` rows keeps metrics exact.
3. **Why wrap mutations in `prisma.$transaction`?** Creating a project + Admin membership, or moving a Kanban card + reordering positions + writing an `ActivityLog` + creating a `Notification`, succeeds or fails atomically.
4. **How does real-time security work?** Unauthenticated sockets are rejected during `io.use`, and `project:join` verifies DB membership so users cannot sniff another team's board events.
