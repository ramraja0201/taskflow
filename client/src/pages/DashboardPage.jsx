import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  ListTodo,
} from "lucide-react";
import { dashboardService } from "../services/dashboardService";
import { getApiError } from "../services/api";
import { TASK_PRIORITY_META } from "../utils/constants";
import { formatDate, formatRelativeTime } from "../utils/formatUtils";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/common/Badge";
import { Avatar } from "../components/common/Avatar";
import { EmptyState } from "../components/common/EmptyState";

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const summary = await dashboardService.getSummary();
        if (active) setData(summary);
      } catch (err) {
        if (active) setError(getApiError(err, "Unable to load dashboard summary.").message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="empty-state" style={{ paddingTop: 90 }}>
        <div className="spinner" />
        <p className="text-sm text-secondary">Loading dashboard metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-error" role="alert">
        <AlertCircle size={16} />
        <span>{error}</span>
      </div>
    );
  }

  const stats = data?.stats || {};
  const deadlines = data?.upcomingDeadlines || [];
  const activity = data?.recentActivity || [];

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>Welcome back, {user?.name?.split(" ")[0]}</h1>
          <p>Here is a live summary of your projects, tasks, and team activity.</p>
        </div>
        <Link to="/projects" className="btn btn-primary">
          <FolderKanban size={15} />
          <span>View projects</span>
        </Link>
      </div>

      <section className="kpi-grid" aria-label="Workspace metrics">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Projects</span>
            <FolderKanban size={16} />
          </div>
          <div className="kpi-value">{stats.totalProjects ?? 0}</div>
          <div className="kpi-sub">
            {stats.activeProjects ?? 0} active · {stats.completedProjects ?? 0} completed
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Assigned Tasks</span>
            <ListTodo size={16} />
          </div>
          <div className="kpi-value">{stats.totalAssignedTasks ?? 0}</div>
          <div className="kpi-sub">{stats.pendingTasks ?? 0} pending completion</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Completed Tasks</span>
            <CheckCircle2 size={16} color="#15803d" />
          </div>
          <div className="kpi-value">{stats.completedTasks ?? 0}</div>
          <div className="kpi-sub">Across active workspaces</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Overdue Tasks</span>
            <AlertTriangle size={16} color={stats.overdueTasks > 0 ? "#b91c1c" : "#64748b"} />
          </div>
          <div className="kpi-value" style={stats.overdueTasks > 0 ? { color: "#b91c1c" } : undefined}>
            {stats.overdueTasks ?? 0}
          </div>
          <div className="kpi-sub">Past due date &amp; open</div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="card">
          <div className="card-header">
            <h2>Upcoming Deadlines (Next 7 Days)</h2>
            <Link to="/tasks" className="text-sm font-medium" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              My tasks <ArrowRight size={14} />
            </Link>
          </div>
          {deadlines.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No upcoming deadlines"
              description="Tasks due within the next 7 days will appear here."
            />
          ) : (
            <div>
              {deadlines.map((task) => {
                const priority = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                return (
                  <div key={task.id} className="list-row">
                    <div style={{ minWidth: 0 }}>
                      <Link
                        to={`/projects/${task.project.id}?taskId=${task.id}`}
                        className="font-medium text-sm"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {task.title}
                      </Link>
                      <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                        {task.project.name} · Due {formatDate(task.dueDate)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <Badge tone={priority.tone}>{priority.label}</Badge>
                      {task.assignee && <Avatar name={task.assignee.name} src={task.assignee.avatarUrl} size="sm" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Recent Activity</h2>
          </div>
          {activity.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="No recent activity"
              description="Project updates, assignments, and comments will show up here."
            />
          ) : (
            <div>
              {activity.map((item) => (
                <div key={item.id} className="activity-item">
                  <Avatar name={item.user?.name} src={item.user?.avatarUrl} size="sm" />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="text-sm">{item.summary}</div>
                    <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                      {item.project?.name} · {formatRelativeTime(item.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
