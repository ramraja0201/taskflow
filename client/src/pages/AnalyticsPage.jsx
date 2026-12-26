import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  TrendingUp,
} from "lucide-react";
import { analyticsService } from "../services/analyticsService";
import { getApiError } from "../services/api";
import { TASK_PRIORITY_META } from "../utils/constants";
import { formatDate } from "../utils/formatUtils";
import { Avatar } from "../components/common/Avatar";
import { Badge } from "../components/common/Badge";
import { ProgressBar } from "../components/common/ProgressBar";
import {
  CompletionTrendChart,
  PriorityDistributionChart,
  ProjectProgressChart,
  StatusDistributionChart,
  TeamWorkloadChart,
} from "../components/analytics/AnalyticsCharts";

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    analyticsService
      .getOverview(days)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getApiError(err, "Unable to load workspace analytics.").message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>Workspace Analytics</h1>
          <p>Real-time reporting calculated directly from your active projects and tasks.</p>
        </div>

        <div className="segmented" role="group" aria-label="Analytics date range">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={days === d ? "active" : ""}
              onClick={() => setDays(d)}
            >
              Last {d}d
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="empty-state" style={{ paddingTop: 90 }}>
          <div className="spinner" />
          <p className="text-sm text-secondary">Loading analytics...</p>
        </div>
      ) : error || !data ? (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error || "Unable to load analytics."}</span>
        </div>
      ) : (
        <>
          <section className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-top">
                <span>Projects</span>
                <FolderKanban size={16} />
              </div>
              <div className="kpi-value">{data.overview.totalProjects}</div>
              <div className="kpi-sub">
                {data.overview.activeProjects} active · {data.overview.completedProjects} completed
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Overall Completion</span>
                <TrendingUp size={16} />
              </div>
              <div className="kpi-value">{data.overview.completionRate}%</div>
              <div className="kpi-sub">
                {data.overview.completedTasks} of {data.overview.totalTasks} tasks done
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Completed Tasks</span>
                <CheckCircle2 size={16} color="#15803d" />
              </div>
              <div className="kpi-value">{data.overview.completedTasks}</div>
              <div className="kpi-sub">{data.overview.pendingTasks} remaining open</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span>Overdue Tasks</span>
                <AlertTriangle
                  size={16}
                  color={data.overview.overdueTasks > 0 ? "#b91c1c" : "#64748b"}
                />
              </div>
              <div
                className="kpi-value"
                style={data.overview.overdueTasks > 0 ? { color: "#b91c1c" } : undefined}
              >
                {data.overview.overdueTasks}
              </div>
              <div className="kpi-sub">Across active workspaces</div>
            </div>
          </section>

          <div className="analytics-grid">
            <section className="card analytics-span-2">
              <div className="card-header">
                <h2>Task Completion Trend (Last {days} Days)</h2>
              </div>
              <div className="card-body">
                <CompletionTrendChart data={data.completionTrends} />
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2>Project Progress Overview</h2>
              </div>
              <div className="card-body">
                <ProjectProgressChart data={data.projectProgress} />
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2>Team Workload Distribution</h2>
              </div>
              <div className="card-body">
                <TeamWorkloadChart data={data.teamWorkload} />
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2>Tasks by Status</h2>
              </div>
              <div className="card-body">
                <StatusDistributionChart data={data.statusDistribution} />
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2>Tasks by Priority</h2>
              </div>
              <div className="card-body">
                <PriorityDistributionChart data={data.priorityDistribution} />
              </div>
            </section>
          </div>

          <div className="analytics-grid">
            <section className="card">
              <div className="card-header">
                <h2>Individual Member Completion Rates</h2>
              </div>
              {data.teamWorkload.length === 0 ? (
                <div className="chart-empty">No assigned tasks yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Assigned</th>
                        <th>Completed</th>
                        <th>Overdue</th>
                        <th>Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.teamWorkload.map((member) => (
                        <tr key={member.userId}>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                              <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                              <span className="font-medium text-sm">{member.name}</span>
                            </div>
                          </td>
                          <td>{member.total}</td>
                          <td>{member.completed}</td>
                          <td className={member.overdue > 0 ? "overdue-text" : "text-muted"}>
                            {member.overdue}
                          </td>
                          <td>
                            <div className="inline-progress">
                              <ProgressBar value={member.completionRate} />
                              <span className="text-xs font-medium">{member.completionRate}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-header">
                <h2>Overdue Tasks ({data.overdueList.length})</h2>
              </div>
              {data.overdueList.length === 0 ? (
                <div className="chart-empty">No overdue tasks across your projects.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Project</th>
                        <th>Priority</th>
                        <th>Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.overdueList.map((task) => {
                        const pMeta =
                          TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                        return (
                          <tr key={task.id}>
                            <td className="font-medium text-sm">{task.title}</td>
                            <td className="text-sm">
                              <Link to={`/projects/${task.projectId}`}>{task.projectName}</Link>
                            </td>
                            <td>
                              <Badge tone={pMeta.tone}>{pMeta.label}</Badge>
                            </td>
                            <td className="overdue-text text-sm">{formatDate(task.dueDate)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
