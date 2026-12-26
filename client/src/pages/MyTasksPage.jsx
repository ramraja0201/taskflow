import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckSquare, Pencil, Search } from "lucide-react";
import { taskService } from "../services/taskService";
import { getApiError } from "../services/api";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../context/ToastContext";
import { TASK_PRIORITY_META } from "../utils/constants";
import { formatDate } from "../utils/formatUtils";
import { Badge } from "../components/common/Badge";
import { EmptyState } from "../components/common/EmptyState";
import { TaskFormModal } from "../components/tasks/TaskFormModal";

export function MyTasksPage() {
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingTask, setEditingTask] = useState(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [sort, setSort] = useState("dueDate_asc");

  const debouncedSearch = useDebounce(search, 300);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { tasks: items } = await taskService.listMyTasks({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(overdue ? { overdue: "true" } : {}),
        sort,
        limit: 100,
      });
      setTasks(items);
    } catch (err) {
      setError(getApiError(err, "Unable to load your tasks.").message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, priority, overdue, sort]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  async function handleStatusChange(task, nextStatus) {
    try {
      await taskService.updateTaskStatus(task.id, { status: nextStatus, position: task.position ?? 0 });
      toast.success("Task status updated");
      fetchTasks();
    } catch (err) {
      toast.error(getApiError(err, "Could not update task status.").message);
    }
  }

  async function handleUpdateTask(payload) {
    await taskService.updateTask(editingTask.id, payload);
    toast.success("Task updated");
    fetchTasks();
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>My Tasks</h1>
          <p>Track all tasks assigned to you across active projects.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="search"
              className="input"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="select filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <select className="select filter-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">All priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <label className="text-sm text-secondary" style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingLeft: 4 }}>
            <input type="checkbox" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} />
            Overdue only
          </label>
        </div>

        <select className="select filter-select" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="dueDate_asc">Due date (soonest)</option>
          <option value="dueDate_desc">Due date (latest)</option>
          <option value="priority_desc">Priority (highest)</option>
          <option value="newest">Newest first</option>
        </select>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <section className="card">
        {loading ? (
          <div className="empty-state">
            <div className="spinner" />
            <p className="text-sm text-secondary">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No tasks match your filters"
            description="Assigned tasks from active projects will show up here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th style={{ width: 64 }}></th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const pMeta = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                  const isOverdue =
                    task.status !== "COMPLETED" && task.dueDate && new Date(task.dueDate) < new Date();

                  return (
                    <tr key={task.id}>
                      <td>
                        <div className="font-medium">{task.title}</div>
                        {task.description && (
                          <div className="text-xs text-muted truncate" style={{ maxWidth: 320 }}>
                            {task.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <Link to={`/projects/${task.project.id}`} className="text-sm">
                          {task.project.name}
                        </Link>
                      </td>
                      <td>
                        <select
                          className="select inline-select"
                          value={task.status}
                          onChange={(e) => handleStatusChange(task, e.target.value)}
                          aria-label={`Change status for ${task.title}`}
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="IN_REVIEW">In Review</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </td>
                      <td>
                        <Badge tone={pMeta.tone}>{pMeta.label}</Badge>
                      </td>
                      <td className={isOverdue ? "overdue-text text-sm" : "text-secondary text-sm"}>
                        {formatDate(task.dueDate)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => setEditingTask(task)}
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TaskFormModal
        open={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        onSubmit={handleUpdateTask}
        initialTask={editingTask}
        canReassign={false}
      />
    </div>
  );
}
