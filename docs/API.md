# TaskFlow REST API Reference

**Base URL:** `/api/v1`

## Response Format

```json
// Success
{
  "success": true,
  "message": "Description of result",
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
}

// Error
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [{ "field": "email", "message": "Invalid email address" }]
}
```

## Authentication

Protected endpoints accept either:
1. `Authorization: Bearer <jwt>` header (takes precedence), **or**
2. `httpOnly` cookie named `taskflow_token` (set automatically on `/auth/register` and `/auth/login`).

## Endpoints

### Health
| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server health check |

### Auth (`/auth`)
| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public (rate-limited) | Create account, hash password, return user + token + cookie |
| `POST` | `/auth/login` | Public (rate-limited) | Authenticate credentials, return user + token + cookie |
| `POST` | `/auth/logout` | Public | Clears auth cookie even if token has expired |
| `GET` | `/auth/me` | Required | Current authenticated user |
| `PATCH` | `/auth/me` | Required | Update `name`, `jobTitle`, `avatarUrl` (`http://`/`https://` only) |
| `PATCH` | `/auth/change-password` | Required (rate-limited) | Verify current password and set new bcrypt hash |

### Dashboard (`/dashboard`)
| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/dashboard/summary` | Required | Live project/task counts, 7-day deadlines, recent activity |

### Projects & Team (`/projects`)
| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/projects` | Member | Query: `search`, `status`, `archived`, `page`, `limit` |
| `POST` | `/projects` | Auth | Creates project and adds creator as `ADMIN` |
| `GET` | `/projects/:projectId` | Member | Details + members + computed metrics |
| `PATCH` | `/projects/:projectId` | Admin / PM | Update details (`ARCHIVED` status blocked here) |
| `PATCH` | `/projects/:projectId/archive` | Admin | Body: `{ isArchived: boolean }` |
| `DELETE` | `/projects/:projectId` | Admin | Cascade deletes project resources |
| `GET` | `/projects/:projectId/members` | Member | Team roster |
| `POST` | `/projects/:projectId/members` | Admin / PM | Invite existing user by email (`ADMIN` assignment restricted to Admins) |
| `PATCH` | `/projects/:projectId/members/:memberId` | Admin / PM | Update role/responsibility (owner protected) |
| `DELETE` | `/projects/:projectId/members/:memberId` | Admin / PM | Remove member (owner & sole Admin protected) |
| `GET` | `/projects/:projectId/activity` | Member | Paginated activity log |

### Tasks (`/tasks` & `/projects/:projectId/tasks`)
| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/tasks/my` | Auth | Assigned tasks (`search`, `status`, `priority`, `overdue`, `sort`, `page`, `limit`) |
| `GET` | `/projects/:projectId/tasks` | Member | Filter by `search`, `status`, `priority`, `assigneeId`, `overdue`, `dueBefore`, `dueAfter`, `sort` |
| `POST` | `/projects/:projectId/tasks` | Admin / PM / Dev | Creates task, logs activity, notifies assignee |
| `GET` | `/tasks/:taskId` | Member | Full task details + comment count |
| `PATCH` | `/tasks/:taskId` | Admin / PM / Dev* | *Dev: assigned/created tasks only; cannot reassign |
| `PATCH` | `/tasks/:taskId/status` | Admin / PM / Dev* | Transactional Kanban column reorder + `completedAt` handling |
| `DELETE` | `/tasks/:taskId` | Admin / PM | Deletes task + logs activity |

### Comments (`/tasks/:taskId/comments` & `/comments`)
| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/tasks/:taskId/comments` | Member | Ordered chronologically |
| `POST` | `/tasks/:taskId/comments` | Admin / PM / Dev | Notifies assignee & creator |
| `PATCH` | `/comments/:commentId` | Author (active member) | Sets `editedAt` |
| `DELETE` | `/comments/:commentId` | Author / Admin / PM (active member) | Deletes comment + logs activity |

### Notifications (`/notifications`)
| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/notifications` | Required | Returns `notifications`, `unreadCount`, `meta` (`unreadOnly`) |
| `PATCH` | `/notifications/read-all` | Required | Marks all current user's notifications read |
| `PATCH` | `/notifications/:id/read` | Recipient only | Marks single notification read |
| `DELETE` | `/notifications/:id` | Recipient only | Deletes notification |

### Analytics (`/analytics`)
| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/analytics/overview` | Auth | Query: `days` (`7`, `30`, `90`, `365`) |
| `GET` | `/analytics/projects/:projectId` | Member | Query: `days` (`7`, `30`, `90`, `365`) |

## HTTP Status Codes

`200` OK · `201` Created · `400` Validation / business rule error · `401` Unauthenticated · `403` Forbidden · `404` Not found · `409` Conflict (duplicate email/member) · `413` Payload too large · `429` Rate limit exceeded · `500` Unexpected server error · `503` Database unavailable.
