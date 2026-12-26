import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatRelativeTime, getInitials } from "../src/utils/formatUtils.js";
import {
  PROJECT_STATUS_META,
  ROLE_META,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
} from "../src/utils/constants.js";

describe("Frontend utility helpers", () => {
  it("formats initials correctly for single, multi-word, and empty names", () => {
    assert.equal(getInitials("Aarav Sharma"), "AS");
    assert.equal(getInitials("Priya"), "PR");
    assert.equal(getInitials("Mary Jane Watson"), "MW");
    assert.equal(getInitials(""), "?");
  });

  it("formats valid and missing dates safely", () => {
    assert.equal(formatDate(null), "—");
    assert.equal(formatDate("not-a-date"), "—");
    assert.match(formatDate("2026-05-14T00:00:00.000Z"), /May 14, 2026/);
  });

  it("formats relative times for recent timestamps", () => {
    assert.equal(formatRelativeTime(new Date().toISOString()), "just now");
    assert.equal(formatRelativeTime(new Date(Date.now() - 5 * 60 * 1000).toISOString()), "5m ago");
    assert.equal(formatRelativeTime(new Date(Date.now() - 2 * 3600 * 1000).toISOString()), "2h ago");
    assert.equal(formatRelativeTime(new Date(Date.now() - 3 * 86400 * 1000).toISOString()), "3d ago");
  });

  it("defines complete metadata maps for statuses, priorities, and RBAC roles", () => {
    assert.deepEqual(Object.keys(TASK_STATUS_META), ["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]);
    assert.deepEqual(Object.keys(TASK_PRIORITY_META), ["LOW", "MEDIUM", "HIGH", "URGENT"]);
    assert.deepEqual(Object.keys(ROLE_META), ["ADMIN", "PROJECT_MANAGER", "DEVELOPER", "VIEWER"]);
    assert.ok(PROJECT_STATUS_META.ACTIVE && PROJECT_STATUS_META.ARCHIVED);
  });
});
