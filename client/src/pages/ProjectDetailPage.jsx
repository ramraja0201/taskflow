import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  Archive,
  ArrowLeft,
  BarChart3,
  Columns3,
  FolderKanban,
  ListTodo,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { projectService } from "../services/projectService";
import { taskService } from "../services/taskService";
import { getApiError } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { PROJECT_STATUS_META, ROLE_META, TASK_PRIORITY_META } from "../utils/constants";
import { formatDate, formatRelativeTime } from "../utils/formatUtils";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Avatar } from "../components/common/Avatar";
import { ProgressBar } from "../components/common/ProgressBar";
import { EmptyState } from "../components/common/EmptyState";
import { ProjectFormModal } from "../components/projects/ProjectFormModal";
import { AddMemberModal } from "../components/projects/AddMemberModal";
import { TaskFormModal } from "../components/tasks/TaskFormModal";
import { KanbanBoard } from "../components/kanban/KanbanBoard";
import { TaskDetailDrawer } from "../components/tasks/TaskDetailDrawer";
import { ProjectAnalyticsPanel } from "../components/analytics/ProjectAnalyticsPanel";
import { ConfirmDialog } from "../components/common/ConfirmDialog";

const TABS = [
  { id: "overview", label: "Overview", icon: FolderKanban },
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "board", label: "Board", icon: Columns3 },
  { id: "team", label: "Team", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "activity", label: "Activity", icon: Activity },
];

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState("overview");
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState("TODO");
  const [selectedTask, setSelectedTask] = useState(null);
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [taskSearch, setTaskSearch] = useState("");
  const [taskStatus, setTaskStatus] = useState("");
  const [taskPriority, setTaskPriority] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskOverdue, setTaskOverdue] = useState(false);
  const [taskSort, setTaskSort] = useState("dueDate_asc");
  const debouncedTaskSearch = useDebounce(taskSearch, 300);

  // Activity state
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await projectService.getProject(projectId);
      setProject(data);
    } catch (err) {
      setError(getApiError(err, "Unable to load project.").message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const loadTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const { tasks: items } = await taskService.listProjectTasks(projectId, {
        ...(debouncedTaskSearch ? { search: debouncedTaskSearch } : {}),
        ...(taskStatus ? { status: taskStatus } : {}),
        ...(taskPriority ? { priority: taskPriority } : {}),
        ...(taskAssignee ? { assigneeId: taskAssignee } : {}),
        ...(taskOverdue ? { overdue: "true" } : {}),
        sort: taskSort,
        limit: 100,
      });
      setTasks(items);
    } catch (err) {
      toast.error(getApiError(err, "Could not load project tasks.").message);
    } finally {
      setTasksLoading(false);
    }
  }, [projectId, debouncedTaskSearch, taskStatus, taskPriority, taskAssignee, taskOverdue, taskSort, toast]);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const { activity: items } = await projectService.getActivity(projectId, { limit: 40 });
      setActivity(items);
    } catch (err) {
      toast.error(getApiError(err, "Could not load project activity.").message);
    } finally {
      setActivityLoading(false);
    }
  }, [projectId, toast]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  // Open task drawer when arriving from a notification or dashboard deep link (?taskId=...)
  useEffect(() => {
    const taskId = searchParams.get("taskId");
    if (!taskId || !project) return;
    taskService
      .getTask(taskId)
      .then((t) => {
        if (t.projectId === projectId) {
          setSelectedTask(t);
        }
      })
      .catch(() => {
        // Ignore stale or inaccessible task links silently
      });
  }, [searchParams, project, projectId]);

  useEffect(() => {
    if (tab === "tasks") loadTasks();
    if (tab === "activity") loadActivity();
  }, [tab, loadTasks, loadActivity]);

  if (loading) {
    return (
      <div className="empty-state" style={{ paddingTop: 90 }}>
        <div className="spinner" />
        <p className="text-sm text-secondary">Loading project workspace...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div>
        <Link to="/projects" className="back-link">
          <ArrowLeft size={15} /> Back to projects
        </Link>
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error || "Project not found."}</span>
        </div>
      </div>
    );
  }

  const role = project.myRole;
  const isArchived = project.isArchived;
  const isAdmin = role === "ADMIN";
  const isManager = role === "ADMIN" || role === "PROJECT_MANAGER";
  const canCreateTask = !isArchived && ["ADMIN", "PROJECT_MANAGER", "DEVELOPER"].includes(role);
  const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.PLANNING;
  const roleMeta = ROLE_META[role] || ROLE_META.VIEWER;

  function canEditTask(task) {
    if (isArchived) return false;
    if (isManager) return true;
    return role === "DEVELOPER" && (task.assigneeId === user?.id || task.createdById === user?.id);
  }

  async function handleUpdateProject(payload) {
    await projectService.updateProject(projectId, payload);
    toast.success("Project updated");
    loadProject();
  }

  async function handleToggleArchive() {
    try {
      await projectService.archiveProject(projectId, !isArchived);
      toast.success(isArchived ? "Project restored" : "Project archived");
      loadProject();
    } catch (err) {
      toast.error(getApiError(err, "Unable to update archive status.").message);
    }
  }

  function handleDeleteProject() {
    setConfirmState({
      title: "Delete project",
      message: `Permanently delete "${project.name}" and all of its tasks, comments, and history? This cannot be undone.`,
      confirmLabel: "Delete project",
      action: async () => {
        await projectService.deleteProject(projectId);
        toast.success("Project deleted");
        navigate("/projects", { replace: true });
      },
    });
  }

  async function handleAddMember(payload) {
    await projectService.addMember(projectId, payload);
    toast.success("Team member added");
    loadProject();
  }

  async function handleRoleChange(memberId, nextRole) {
    try {
      await projectService.updateMember(projectId, memberId, { role: nextRole });
      toast.success("Member role updated");
      loadProject();
    } catch (err) {
      toast.error(getApiError(err, "Could not update member role.").message);
    }
  }

  function handleRemoveMember(member) {
    setConfirmState({
      title: "Remove team member",
      message: `Remove ${member.user.name} from "${project.name}"? Their open tasks in this project will be unassigned.`,
      confirmLabel: "Remove member",
      action: async () => {
        await projectService.removeMember(projectId, member.id);
        toast.success("Member removed");
        loadProject();
      },
    });
  }

  async function handleSaveTask(payload) {
    if (editingTask) {
      const updated = await taskService.updateTask(editingTask.id, payload);
      if (selectedTask?.id === updated.id) setSelectedTask(updated);
      toast.success("Task updated");
    } else {
      await taskService.createTask(projectId, payload);
      toast.success("Task created");
    }
    loadTasks();
    loadProject();
    setBoardRefreshKey((k) => k + 1);
  }

  async function handleTaskStatusChange(task, nextStatus) {
    try {
      await taskService.updateTaskStatus(task.id, { status: nextStatus, position: task.position ?? 0 });
      toast.success("Task status updated");
      loadTasks();
      loadProject();
    } catch (err) {
      toast.error(getApiError(err, "Could not update task status.").message);
    }
  }

  function handleDeleteTask(task) {
    setConfirmState({
      title: "Delete task",
      message: `Permanently delete "${task.title}" and all of its comments?`,
      confirmLabel: "Delete task",
      action: async () => {
        await taskService.deleteTask(task.id);
        toast.success("Task deleted");
        loadTasks();
        loadProject();
        setBoardRefreshKey((k) => k + 1);
      },
    });
  }

  async function runConfirmedAction() {
    if (!confirmState?.action) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      toast.error(getApiError(err, "Action failed.").message);
    } finally {
      setConfirmLoading(false);
    }
  }

  return (
    <div>
      <Link to="/projects" className="back-link">
        <ArrowLeft size={15} /> Back to projects
      </Link>

      <div className="page-header">
        <div className="page-header-meta">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1>{project.name}</h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge tone={roleMeta.tone}>Your role: {roleMeta.label}</Badge>
          </div>
          <p>{project.description || "No description added yet."}</p>
        </div>

        <div className="toolbar-group">
          {isManager && !isArchived && (
            <Button variant="secondary" onClick={() => setEditProjectOpen(true)}>
              <Pencil size={14} /> Edit
            </Button>
          )}
          {isAdmin && (
            <Button variant="secondary" onClick={handleToggleArchive}>
              {isArchived ? <RotateCcw size={14} /> : <Archive size={14} />}
              {isArchived ? "Restore" : "Archive"}
            </Button>
          )}
          {isAdmin && (
            <Button variant="danger" onClick={handleDeleteProject}>
              <Trash2 size={14} /> Delete
            </Button>
          )}
        </div>
      </div>

      {isArchived && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <Archive size={16} />
          <span>This project is archived and read-only. Restore it to make changes.</span>
        </div>
      )}

      <nav className="tabs" aria-label="Project workspace tabs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`tab-btn ${tab === id ? "active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="overview-grid">
          <section className="card">
            <div className="card-header">
              <h2>Project Progress</h2>
            </div>
            <div className="card-body form-stack">
              <ProgressBar
                value={project.metrics?.completionPercentage ?? 0}
                label="Overall task completion"
              />
              <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginBottom: 0, marginTop: 8 }}>
                <div className="kpi-card">
                  <div className="kpi-top">Total Tasks</div>
                  <div className="kpi-value">{project.metrics?.totalTasks ?? 0}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-top">Completed</div>
                  <div className="kpi-value" style={{ color: "#15803d" }}>
                    {project.metrics?.completedTasks ?? 0}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-top">Overdue</div>
                  <div className="kpi-value" style={project.metrics?.overdueTasks > 0 ? { color: "#b91c1c" } : undefined}>
                    {project.metrics?.overdueTasks ?? 0}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Details</h2>
            </div>
            <div className="card-body meta-list">
              <div className="meta-row">
                <span className="text-muted">Owner</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Avatar name={project.owner?.name} src={project.owner?.avatarUrl} size="sm" />
                  <span className="font-medium">{project.owner?.name}</span>
                </span>
              </div>
              <div className="meta-row">
                <span className="text-muted">Status</span>
                <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              </div>
              <div className="meta-row">
                <span className="text-muted">Deadline</span>
                <span className="font-medium">{formatDate(project.deadline)}</span>
              </div>
              <div className="meta-row">
                <span className="text-muted">Team Size</span>
                <span className="font-medium">{project.members?.length ?? 0} members</span>
              </div>
              <div className="meta-row">
                <span className="text-muted">Created</span>
                <span className="text-secondary">{formatDate(project.createdAt)}</span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TASKS TAB */}
      {tab === "tasks" && (
        <div>
          <div className="toolbar">
            <div className="toolbar-group">
              <div className="search-input-wrap">
                <Search size={15} />
                <input
                  type="search"
                  className="input"
                  placeholder="Search tasks..."
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                />
              </div>

              <select className="select filter-select" value={taskStatus} onChange={(e) => setTaskStatus(e.target.value)}>
                <option value="">All statuses</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
              </select>

              <select className="select filter-select" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>
                <option value="">All priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              <select className="select filter-select" value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)}>
                <option value="">All assignees</option>
                {project.members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name}
                  </option>
                ))}
              </select>

              <label className="text-sm text-secondary" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <input type="checkbox" checked={taskOverdue} onChange={(e) => setTaskOverdue(e.target.checked)} />
                Overdue
              </label>
            </div>

            <div className="toolbar-group">
              <select className="select filter-select" value={taskSort} onChange={(e) => setTaskSort(e.target.value)}>
                <option value="dueDate_asc">Due date</option>
                <option value="priority_desc">Priority</option>
                <option value="newest">Newest</option>
              </select>

              {canCreateTask && (
                <Button
                  onClick={() => {
                    setEditingTask(null);
                    setTaskModalOpen(true);
                  }}
                >
                  <Plus size={15} /> New task
                </Button>
              )}
            </div>
          </div>

          <section className="card">
            {tasksLoading ? (
              <div className="empty-state">
                <div className="spinner" />
              </div>
            ) : tasks.length === 0 ? (
              <EmptyState
                icon={ListTodo}
                title="No tasks yet"
                description="Create your first task or adjust your filters."
                action={
                  canCreateTask && (
                    <Button
                      onClick={() => {
                        setEditingTask(null);
                        setTaskModalOpen(true);
                      }}
                    >
                      <Plus size={15} /> Create task
                    </Button>
                  )
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th>Assignee</th>
                      <th>Due Date</th>
                      <th style={{ width: 92 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => {
                      const pMeta = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                      const modifiable = canEditTask(task);
                      const overdue =
                        task.status !== "COMPLETED" && task.dueDate && new Date(task.dueDate) < new Date();

                      return (
                        <tr key={task.id}>
                          <td>
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ border: "none", padding: 0, textAlign: "left", background: "transparent" }}
                              onClick={() => setSelectedTask(task)}
                            >
                              <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                                {task.title}
                              </div>
                              {task.description && (
                                <div className="text-xs text-muted truncate" style={{ maxWidth: 300 }}>
                                  {task.description}
                                </div>
                              )}
                            </button>
                          </td>
                          <td>
                            {modifiable ? (
                              <select
                                className="select inline-select"
                                value={task.status}
                                onChange={(e) => handleTaskStatusChange(task, e.target.value)}
                              >
                                <option value="TODO">To Do</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="IN_REVIEW">In Review</option>
                                <option value="COMPLETED">Completed</option>
                              </select>
                            ) : (
                              <Badge tone="neutral">{task.status.replace("_", " ")}</Badge>
                            )}
                          </td>
                          <td>
                            <Badge tone={pMeta.tone}>{pMeta.label}</Badge>
                          </td>
                          <td>
                            {task.assignee ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                                <Avatar name={task.assignee.name} src={task.assignee.avatarUrl} size="sm" />
                                <span className="text-sm">{task.assignee.name}</span>
                              </span>
                            ) : (
                              <span className="text-xs text-muted">Unassigned</span>
                            )}
                          </td>
                          <td className={overdue ? "overdue-text text-sm" : "text-secondary text-sm"}>
                            {formatDate(task.dueDate)}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                              {modifiable && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon"
                                  onClick={() => {
                                    setEditingTask(task);
                                    setTaskModalOpen(true);
                                  }}
                                  aria-label={`Edit ${task.title}`}
                                >
                                  <Pencil size={15} />
                                </button>
                              )}
                              {isManager && !isArchived && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon"
                                  onClick={() => handleDeleteTask(task)}
                                  aria-label={`Delete ${task.title}`}
                                  style={{ color: "var(--danger-text)" }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* BOARD TAB (Kanban + Socket.IO) */}
      {tab === "board" && (
        <KanbanBoard
          projectId={projectId}
          role={role}
          isArchived={isArchived}
          refreshKey={boardRefreshKey}
          onAddTask={(columnStatus) => {
            setEditingTask(null);
            setDefaultTaskStatus(columnStatus);
            setTaskModalOpen(true);
          }}
          onSelectTask={(task) => setSelectedTask(task)}
          onBoardChanged={() => loadProject()}
        />
      )}

      {/* TEAM TAB */}
      {tab === "team" && (
        <section className="card">
          <div className="card-header">
            <h2>Project Team ({project.members.length})</h2>
            {isManager && !isArchived && (
              <Button size="sm" onClick={() => setAddMemberOpen(true)}>
                <UserPlus size={14} /> Add member
              </Button>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Responsibility</th>
                  <th>Joined</th>
                  <th style={{ width: 64 }}></th>
                </tr>
              </thead>
              <tbody>
                {project.members.map((member) => {
                  const isOwner = member.userId === project.ownerId;
                  const canManageMember =
                    isManager && !isArchived && !isOwner && (isAdmin || member.role !== "ADMIN");
                  const mRole = ROLE_META[member.role] || ROLE_META.VIEWER;

                  return (
                    <tr key={member.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <Avatar name={member.user.name} src={member.user.avatarUrl} size="sm" />
                          <div>
                            <div className="font-medium">
                              {member.user.name}{" "}
                              {isOwner && (
                                <span className="text-xs text-muted" style={{ fontWeight: 400 }}>
                                  (Owner)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted">{member.user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {canManageMember ? (
                          <select
                            className="select inline-select"
                            value={member.role}
                            onChange={(e) => handleRoleChange(member.id, e.target.value)}
                          >
                            {isAdmin && <option value="ADMIN">Admin</option>}
                            <option value="PROJECT_MANAGER">Project Manager</option>
                            <option value="DEVELOPER">Developer</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                        ) : (
                          <Badge tone={mRole.tone}>{mRole.label}</Badge>
                        )}
                      </td>
                      <td className="text-secondary text-sm">{member.responsibility || "—"}</td>
                      <td className="text-muted text-sm">{formatDate(member.joinedAt)}</td>
                      <td>
                        {canManageMember && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => handleRemoveMember(member)}
                            aria-label={`Remove ${member.user.name}`}
                            style={{ color: "var(--danger-text)" }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ANALYTICS TAB */}
      {tab === "analytics" && (
        <ProjectAnalyticsPanel projectId={projectId} refreshKey={boardRefreshKey} />
      )}

      {/* ACTIVITY TAB */}
      {tab === "activity" && (
        <section className="card">
          <div className="card-header">
            <h2>Activity History</h2>
          </div>
          {activityLoading ? (
            <div className="empty-state">
              <div className="spinner" />
            </div>
          ) : activity.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity recorded yet"
              description="Changes to this project, tasks, members, and comments will appear chronologically."
            />
          ) : (
            <div>
              {activity.map((item) => (
                <div key={item.id} className="activity-item">
                  <Avatar name={item.user?.name} src={item.user?.avatarUrl} size="sm" />
                  <div style={{ flex: 1 }}>
                    <div className="text-sm">{item.summary}</div>
                    <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                      {formatRelativeTime(item.createdAt)} · {formatDate(item.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ProjectFormModal
        open={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        onSubmit={handleUpdateProject}
        initialProject={project}
      />

      <AddMemberModal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        onSubmit={handleAddMember}
        actorRole={role}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
          setDefaultTaskStatus("TODO");
        }}
        onSubmit={handleSaveTask}
        members={project.members}
        initialTask={editingTask}
        defaultStatus={defaultTaskStatus}
        canReassign={isManager}
      />

      <TaskDetailDrawer
        task={selectedTask}
        role={role}
        isArchived={isArchived}
        onClose={() => {
          setSelectedTask(null);
          if (searchParams.has("taskId")) {
            searchParams.delete("taskId");
            setSearchParams(searchParams, { replace: true });
          }
        }}
        onEditTask={(t) => {
          setEditingTask(t);
          setTaskModalOpen(true);
        }}
        onTaskUpdated={(updated) => {
          setSelectedTask(updated);
          loadTasks();
          loadProject();
          setBoardRefreshKey((k) => k + 1);
        }}
        onTaskDeleted={() => {
          loadTasks();
          loadProject();
          setBoardRefreshKey((k) => k + 1);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={runConfirmedAction}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        loading={confirmLoading}
      />
    </div>
  );
}
