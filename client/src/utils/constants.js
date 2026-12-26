export const TASK_STATUS_META = {
  TODO: { label: "To Do", tone: "neutral" },
  IN_PROGRESS: { label: "In Progress", tone: "blue" },
  IN_REVIEW: { label: "In Review", tone: "amber" },
  COMPLETED: { label: "Completed", tone: "green" },
};

export const TASK_PRIORITY_META = {
  LOW: { label: "Low", tone: "neutral" },
  MEDIUM: { label: "Medium", tone: "blue" },
  HIGH: { label: "High", tone: "amber" },
  URGENT: { label: "Urgent", tone: "red" },
};

export const PROJECT_STATUS_META = {
  PLANNING: { label: "Planning", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "blue" },
  ON_HOLD: { label: "On Hold", tone: "amber" },
  COMPLETED: { label: "Completed", tone: "green" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const ROLE_META = {
  ADMIN: { label: "Admin", tone: "blue" },
  PROJECT_MANAGER: { label: "Project Manager", tone: "amber" },
  DEVELOPER: { label: "Developer", tone: "green" },
  VIEWER: { label: "Viewer", tone: "neutral" },
};
