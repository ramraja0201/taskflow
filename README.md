# TaskFlow — Full-Stack Project & Team Management Platform

TaskFlow is a production-style SaaS project and team management platform built with **React**, **Node.js**, **Express**, **PostgreSQL**, **Prisma ORM**, and **Socket.IO**.

---

## 1. Project Overview

TaskFlow centralizes project tracking, role-based team collaboration, Kanban execution, task discussions, real-time notifications, and live analytics inside one clean, responsive workspace.

## 2. Problem Statement

Teams often split work across disconnected spreadsheets, chat threads, and static task lists—leading to missed deadlines, unclear ownership, and zero visibility into project progress. TaskFlow solves this with a single unified platform backed by strict authentication, project-scoped role-based access control (RBAC), transactional database updates, and real-time event syncing.

## 3. Features

- **Authentication & Account Security** — Registration, login, logout, `bcrypt` password hashing, JWT via `httpOnly` cookie (with `Bearer` header support for API clients), protected routes, profile updates, and password changes.
- **Workspace Dashboard** — Live counts for total/active/completed projects, assigned/pending/completed/overdue tasks, 7-day upcoming deadlines, and recent activity feed.
- **Project Management** — Create, edit, archive, restore, and delete projects; dynamic completion percentages; deadline tracking; search and status filtering.
- **Team Management & RBAC** — Project-scoped roles (`ADMIN`, `PROJECT_MANAGER`, `DEVELOPER`, `VIEWER`), member invitations by email, responsibility labels, and sole-Admin/owner protection.
- **Task Management** — Create, edit, delete, assign, prioritize (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), filter, search, sort (including cross-page priority sort), and overdue indicators.
- **Interactive Kanban Board** — 4-column drag-and-drop board (`@dnd-kit/core`) with optimistic updates, API rollback on error, role-based drag guards, and live Socket.IO syncing across tabs/users.
- **Comments & Activity History** — Slide-over task detail drawer with real-time comments, edit-own indicators, role-checked deletion, and immutable project activity logs.
- **Real-Time Notifications** — Private WebSocket notification rooms, unread counters in sidebar & topbar, mark read / mark all read / delete, and deep links directly to the target project/task.
- **Analytics & Reporting** — Interactive Recharts dashboards (workspace-wide and per-project) with 7/30/90-day date filters: completion trends, status/priority breakdowns, project progress bars, team workload stacks, member completion rates, and overdue reports.
- **Usability & Polish** — Responsive mobile drawer layout, confirmation dialogs for destructive actions, toast feedback, loading/empty/error states, `404` and `403` views.

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, React Router 6, Axios, Recharts, `@dnd-kit/core`, `socket.io-client`, `lucide-react`, CSS3 |
| **Backend** | Node.js, Express 4, Socket.IO 4, Zod, `bcryptjs`, `jsonwebtoken`, Helmet, CORS, `express-rate-limit` |
| **Database** | PostgreSQL (Neon recommended), Prisma ORM 6 |
| **Testing** | Node.js built-in test runner (`node --test`) |
| **Deployment** | Vercel (`client/vercel.json`) & Render (`render.yaml`) |

## 5. Architecture Overview

```mermaid
flowchart LR
    Client["React SPA (Vite + Router + Recharts + dnd-kit)"]
    API["Express REST API (/api/v1)"]
    WS["Socket.IO Server (Rooms: user & project)"]
    Prisma["Prisma ORM"]
    DB["PostgreSQL (Neon)"]

    Client -- "HTTPS REST + JWT Cookie / Bearer" --> API
    Client -- "Authenticated WebSocket" --> WS
    API --> Prisma
    API -- "Emit realtime events" --> WS
    WS -. "Live Updates & Notifications" .-> Client
    Prisma --> DB
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for full request lifecycle, RBAC matrix, and security design.

## 6. Database ER Diagram

```mermaid
erDiagram
    User ||--o{ Project : "owns"
    User ||--o{ ProjectMember : "joins"
    Project ||--o{ ProjectMember : "has"
    Project ||--o{ Task : "contains"
    User ||--o{ Task : "assigned to"
    User ||--o{ Task : "created by"
    Task ||--o{ Comment : "has"
    User ||--o{ Comment : "writes"
    User ||--o{ Notification : "receives"
    Project ||--o{ ActivityLog : "records"
    User ||--o{ ActivityLog : "performs"
```

See [docs/DATABASE.md](./docs/DATABASE.md) for tables, indexes, foreign keys, and cascade rules.

## 7. Folder Structure

```text
taskflow/
├── client/                    # React (Vite) frontend
│   ├── src/
│   │   ├── components/        # common, projects, tasks, kanban, analytics
│   │   ├── context/           # AuthContext, SocketContext, ToastContext
│   │   ├── hooks/             # useDebounce
│   │   ├── layouts/           # AuthLayout, AppLayout
│   │   ├── pages/             # Login, Register, Dashboard, Projects, ProjectDetail,
│   │   │                      # MyTasks, Analytics, Notifications, Profile, 404, 403
│   │   ├── routes/            # RouteGuards (ProtectedRoute, PublicOnlyRoute)
│   │   ├── services/          # api, auth, dashboard, project, task, comment, notification, analytics
│   │   ├── styles/            # variables, global, components, layout, workspace, kanban, analytics
│   │   └── utils/             # constants, formatUtils
│   ├── tests/                 # Frontend unit tests
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── server/                    # Node.js + Express + Socket.IO backend
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── config/            # env, db, cors, socket
│   │   ├── controllers/       # HTTP request/response adapters
│   │   ├── middleware/        # auth, rbac, validate, rateLimiter, errorHandler
│   │   ├── routes/            # Versioned REST routes (/api/v1/*)
│   │   ├── services/          # Business logic & Prisma transactions
│   │   ├── utils/             # ApiError, apiResponse, asyncHandler, jwt, password
│   │   ├── validators/        # Zod schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                 # API integration & multi-session Socket.IO tests
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   └── taskflow.postman_collection.json
├── render.yaml
└── README.md
```

## 8. Installation Instructions

Prerequisites: **Node.js 18+**, **npm**, and a **PostgreSQL** database (local or [Neon](https://neon.tech)).

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

## 9. Environment Variable Setup

**Never commit real `.env` files.** Copy each `.env.example` and fill in values:

### `server/.env`
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
JWT_SECRET="replace-with-a-random-32+-character-secret"
JWT_EXPIRES_IN="7d"
CLIENT_URL="http://localhost:5173"
```

### `client/.env`
```env
VITE_API_BASE_URL="http://localhost:5000/api/v1"
VITE_SOCKET_URL="http://localhost:5000"
```

## 10. Database Migration & Seed Instructions

```bash
cd server
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
```

For production databases (Render / Neon), use:
```bash
npx prisma migrate deploy
```
*(Do **not** run `prisma migrate reset` in production.)*

## 11. Startup Commands

Run in two terminals:

```bash
# Terminal 1 — Backend API + Socket.IO (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite App (http://localhost:5173)
cd client
npm run dev
```

## 12. API Documentation

Full endpoint reference is in [docs/API.md](./docs/API.md) and a ready-to-import Postman collection is at [docs/taskflow.postman_collection.json](./docs/taskflow.postman_collection.json).

Base URL: `/api/v1` · Health check: `GET /api/v1/health`.

## 13. Authentication & Authorization

- Passwords hashed with `bcryptjs` (salt rounds `10`).
- JWT tokens verified from `Authorization: Bearer` header (priority) or `httpOnly` cookie (`taskflow_token`).
- Every project/task/comment/analytics endpoint enforces **project-scoped RBAC** against `ProjectMember` in PostgreSQL to prevent IDOR attacks.
- Archived projects are strictly read-only at the service layer.

## 14. Socket.IO Event Documentation

| Direction | Event | Room / Guard | Purpose |
| --- | --- | --- | --- |
| Client → Server | `project:join` | Verifies `ProjectMember` in DB | Subscribe to live board/comment events |
| Client → Server | `project:leave` | Authenticated | Unsubscribe on unmount |
| Server → Client | `notification:new` | `user:<recipientId>` | Push private notification live |
| Server → Client | `task:created` / `task:updated` / `task:moved` / `task:deleted` | `project:<projectId>` | Sync Kanban board across users |
| Server → Client | `comment:created` / `comment:updated` / `comment:deleted` | `project:<projectId>` | Sync task discussion drawer live |

## 15. Testing Instructions

```bash
# Backend integration + multi-session Socket.IO tests (in-memory Prisma stub)
cd server
npm test

# Frontend utility unit tests
cd ../client
npm test

# Prisma schema check & frontend production build
cd ../server && npx prisma validate
cd ../client && npm run build
```

## 16. Deployment Instructions

### Backend (Render)
1. Push repository to GitHub (excluding `.env` files).
2. In Render, create a new **Blueprint** or **Web Service** using [render.yaml](./render.yaml) (`rootDir: server`).
3. Set `DATABASE_URL` (Neon connection string with `?sslmode=require`) and `CLIENT_URL` (your Vercel URL).
4. Health check uses `GET /api/v1/health`. `startCommand` runs `npx prisma migrate deploy && npm start`.

### Frontend (Vercel)
1. Import the repo into Vercel with **Root Directory:** `client`.
2. Build command: `npm run build` · Output directory: `dist`.
3. Set `VITE_API_BASE_URL` (e.g. `https://your-api.onrender.com/api/v1`) and `VITE_SOCKET_URL` (e.g. `https://your-api.onrender.com`).
4. [client/vercel.json](./client/vercel.json) provides SPA route fallback for React Router deep links.

## 17. Demo Accounts (Development Seed Only)

After running `npm run prisma:seed`, all demo accounts share password `Password123!`:
- **Admin:** `admin@taskflow.dev`
- **Project Manager:** `pm@taskflow.dev`
- **Developer:** `dev@taskflow.dev`
- **Viewer:** `viewer@taskflow.dev`

*(Change or skip seeding demo accounts in production environments.)*

## 18. Screenshots

> *Placeholders — add real captures after connecting PostgreSQL and running locally:*
> - `docs/screenshots/dashboard.png` — Workspace Dashboard
> - `docs/screenshots/kanban.png` — Interactive Kanban Board & Comments Drawer
> - `docs/screenshots/analytics.png` — Recharts Analytics Dashboard
