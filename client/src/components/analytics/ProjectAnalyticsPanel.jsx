import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, ListTodo, TrendingUp } from "lucide-react";
import { analyticsService } from "../../services/analyticsService";
import { getApiError } from "../../services/api";
import { ROLE_META, TASK_PRIORITY_META } from "../../utils/constants";
import { formatDate } from "../../utils/formatUtils";
import { Avatar } from "../common/Avatar";
import { Badge } from "../common/Badge";
import { ProgressBar } from "../common/ProgressBar";
import {
  CompletionTrendChart,
  PriorityDistributionChart,
  StatusDistributionChart,
  TeamWorkloadChart,
} from "./AnalyticsCharts";

export function ProjectAnalyticsPanel({ projectId, refreshKey = 0 }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    analyticsService
      .getProjectAnalytics(projectId, days)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getApiError(err, "Unable to load project analytics.").message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, days, refreshKey]);

  if (loading) {
    return (
      <div className="empty-state" style={{ paddingTop: 64 }}>
        <div className="spinner" />
        <p className="text-sm text-secondary">Calculating project analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="alert alert-error" role="alert">
        <AlertCircle size={16} />
        <span>{error || "No analytics available."}</span>
      </div>
    );
  }

  const { summary, completionTrends, statusDistribution, priorityDistribution, teamWorkload, overdueList } = data;

  return (
    <div>
      <div className="toolbar">
        <h2 style={{ fontSize: 15 }}>Project Performance &amp; Reports</h2>
        <div className="segmented" role="group" aria-label="Trend date range">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={days === d ? "active" : ""}
              onClick={() => setDays(d)}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Completion Rate</span>
            <TrendingUp size={16} />
          </div>
          <div className="kpi-value">{summary.completionPercentage}%</div>
          <div className="kpi-sub">
            {summary.completedTasks} of {summary.totalTasks} tasks done
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Total Tasks</span>
            <ListTodo size={16} />
          </div>
          <div className="kpi-value">{summary.totalTasks}</div>
          <div className="kpi-sub">{summary.pendingTasks} open</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Completed</span>
            <CheckCircle2 size={16} color="#15803d" />
          </div>
          <div className="kpi-value">{summary.completedTasks}</div>
          <div className="kpi-sub">All time in project</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Overdue Tasks</span>
            <AlertTriangle size={16} color={summary.overdueTasks > 0 ? "#b91c1c" : "#64748b"} />
          </div>
          <div className="kpi-value" style={summary.overdueTasks > 0 ? { color: "#b91c1c" } : undefined}>
            {summary.overdueTasks}
          </div>
          <div className="kpi-sub">Need attention</div>
        </div>
      </section>

      <div className="analytics-grid">
        <section className="card analytics-span-2">
          <div className="card-header">
            <h2>Completed Tasks Over Time (Last {days} Days)</h2>
          </div>
          <div className="card-body">
            <CompletionTrendChart data={completionTrends} />
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Tasks by Status</h2>
          </div>
          <div className="card-body">
            <StatusDistributionChart data={statusDistribution} />
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Tasks by Priority</h2>
          </div>
          <div className="card-body">
            <PriorityDistributionChart data={priorityDistribution} />
          </div>
        </section>

        <section className="card analytics-span-2">
          <div className="card-header">
            <h2>Member Workload Distribution</h2>
          </div>
          <div className="card-body">
            <TeamWorkloadChart data={teamWorkload} />
          </div>
        </section>
      </div>

      <div className="analytics-grid">
        <section className="card">
          <div className="card-header">
            <h2>Member Contribution &amp; Completion Rates</h2>
          </div>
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
                {teamWorkload.map((member) => {
                  const roleMeta = ROLE_META[member.role] || ROLE_META.DEVELOPER;
                  return (
                    <tr key={member.userId}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                          <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                          <div>
                            <div className="font-medium text-sm">{member.name}</div>
                            <span className="text-xs text-muted">{roleMeta.label}</span>
                          </div>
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Overdue Task Report ({overdueList.length})</h2>
          </div>
          {overdueList.length === 0 ? (
            <div className="chart-empty">No overdue tasks in this project.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Assignee</th>
                    <th>Priority</th>
                    <th>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueList.map((task) => {
                    const pMeta = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
                    return (
                      <tr key={task.id}>
                        <td className="font-medium text-sm">{task.title}</td>
                        <td className="text-sm text-secondary">{task.assigneeName || "Unassigned"}</td>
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
    </div>
  );
}
