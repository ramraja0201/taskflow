import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TASK_PRIORITY_META, TASK_STATUS_META } from "../../utils/constants";

const STATUS_COLORS = {
  TODO: "#94a3b8",
  IN_PROGRESS: "#2563eb",
  IN_REVIEW: "#d97706",
  COMPLETED: "#16a34a",
};

const PRIORITY_COLORS = {
  LOW: "#94a3b8",
  MEDIUM: "#3b82f6",
  HIGH: "#d97706",
  URGENT: "#dc2626",
};

const tooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "6px",
  fontSize: "12.5px",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
};

function EmptyChart({ message = "No data available for this range yet." }) {
  return <div className="chart-empty">{message}</div>;
}

export function CompletionTrendChart({ data = [] }) {
  const hasAny = data.some((d) => d.completed > 0);
  if (!data.length || !hasAny) {
    return <EmptyChart message="No completed tasks recorded in this date range." />;
  }

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="completedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
            minTickGap={22}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed tasks"
            stroke="#2563eb"
            strokeWidth={2}
            fill="url(#completedFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDistributionChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return <EmptyChart message="Create tasks to view status distribution." />;
  }

  const formatted = data.map((item) => ({
    ...item,
    label: TASK_STATUS_META[item.status]?.label || item.status,
  }));

  return (
    <div className="chart-box-sm">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "#475569" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]} maxBarSize={52}>
            {formatted.map((entry) => (
              <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || "#2563eb"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PriorityDistributionChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return <EmptyChart message="Create tasks to view priority distribution." />;
  }

  const formatted = data.map((item) => ({
    ...item,
    label: TASK_PRIORITY_META[item.priority]?.label || item.priority,
  }));

  return (
    <div className="chart-box-sm">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "#475569" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]} maxBarSize={52}>
            {formatted.map((entry) => (
              <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority] || "#2563eb"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ProjectProgressChart({ data = [] }) {
  if (!data.length) {
    return <EmptyChart message="Create a project to see completion progress." />;
  }

  const formatted = data.map((item) => ({
    ...item,
    shortName: item.name.length > 22 ? `${item.name.slice(0, 21)}…` : item.name,
  }));

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={formatted}
          layout="vertical"
          margin={{ top: 6, right: 20, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            unit="%"
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            width={130}
            tick={{ fontSize: 12, fill: "#334155" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, "Completion"]} />
          <Bar dataKey="completionPercentage" fill="#2563eb" radius={[0, 4, 4, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TeamWorkloadChart({ data = [] }) {
  const hasTasks = data.some((member) => member.total > 0);
  if (!data.length || !hasTasks) {
    return <EmptyChart message="Assign tasks to team members to view workload." />;
  }

  const formatted = data.map((item) => ({
    ...item,
    shortName: item.name.split(" ")[0],
    activePending: Math.max(0, item.pending - item.overdue),
  }));

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="shortName"
            tick={{ fontSize: 12, fill: "#475569" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11.5, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="completed" name="Completed" stackId="tasks" fill="#16a34a" maxBarSize={44} />
          <Bar dataKey="activePending" name="In Progress / Open" stackId="tasks" fill="#2563eb" maxBarSize={44} />
          <Bar dataKey="overdue" name="Overdue" stackId="tasks" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
