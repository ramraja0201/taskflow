# TaskFlow Database Documentation

## Overview

TaskFlow uses **PostgreSQL** managed through **Prisma ORM 6** (`server/prisma/schema.prisma`). Primary keys are UUIDs to prevent sequential ID enumeration in API URLs.

## Tables & Relationships

| Model (Table) | Key Fields | Foreign Keys / Delete Rules | Indexes / Constraints |
| --- | --- | --- | --- |
| `User` (`users`) | `id`, `name`, `email`, `passwordHash`, `avatarUrl`, `jobTitle` | — | `email` unique |
| `Project` (`projects`) | `id`, `name`, `description`, `status`, `deadline`, `isArchived`, `ownerId` | `ownerId` → `User` (`Restrict`) | `(ownerId)`, `(status, isArchived)`, `(deadline)` |
| `ProjectMember` (`project_members`) | `id`, `projectId`, `userId`, `role`, `responsibility`, `joinedAt` | `projectId` → `Project` (`Cascade`), `userId` → `User` (`Cascade`) | unique `(projectId, userId)`, `(userId)` |
| `Task` (`tasks`) | `id`, `title`, `description`, `status`, `priority`, `position`, `dueDate`, `completedAt` | `projectId` (`Cascade`), `assigneeId` (`SetNull`), `createdById` (`Restrict`) | `(projectId, status, position)`, `(assigneeId, status)`, `(priority)`, `(dueDate)` |
| `Comment` (`comments`) | `id`, `content`, `taskId`, `authorId`, `editedAt` | `taskId` (`Cascade`), `authorId` (`Cascade`) | `(taskId, createdAt)` |
| `Notification` (`notifications`) | `id`, `recipientId`, `actorId`, `projectId`, `taskId`, `type`, `title`, `message`, `isRead` | `recipientId` (`Cascade`), `actorId` (`SetNull`), `projectId` (`Cascade`), `taskId` (`Cascade`) | `(recipientId, isRead, createdAt)` |
| `ActivityLog` (`activity_logs`) | `id`, `projectId`, `userId`, `taskId`, `action`, `entityType`, `entityId`, `summary` | `projectId` (`Cascade`), `userId` (`Cascade`), `taskId` (`SetNull`) | `(projectId, createdAt)`, `(userId)` |

## Neon PostgreSQL Notes

- Always include `?sslmode=require` in `DATABASE_URL`.
- For running `prisma migrate dev` or `prisma migrate deploy`, use Neon's **direct (non-pooled)** connection string if PgBouncer blocks advisory locks.
- Enable Neon point-in-time restore/branching before applying production schema migrations.
- Run `npx prisma migrate deploy` (never `migrate reset`) in production.
