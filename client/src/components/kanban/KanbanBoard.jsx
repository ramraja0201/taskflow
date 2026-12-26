import { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, GripVertical, MessageSquare, Plus } from "lucide-react";
import { taskService } from "../../services/taskService";
import { getApiError } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import { TASK_PRIORITY_META } from "../../utils/constants";
import { formatDate } from "../../utils/formatUtils";
import { Badge } from "../common/Badge";
import { Avatar } from "../common/Avatar";

const COLUMNS = [
  { id: "TODO", title: "To Do" },
  { id: "IN_PROGRESS", title: "In Progress" },
  { id: "IN_REVIEW", title: "In Review" },
  { id: "COMPLETED", title: "Completed" },
];

function KanbanCardContent({ task, canDrag, dragListeners, dragAttributes, isOverlay = false }) {
  const priority = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;
  const isOverdue =
    task.status !== "COMPLETED" && task.dueDate && new Date(task.dueDate) < new Date();

  return (
    <>
      <div className="kanban-card-top">
        <div className="kanban-card-title">{task.title}</div>
        {canDrag && !isOverlay && (
          <button
            type="button"
            className="kanban-drag-handle"
            aria-label={`Drag ${task.title}`}
            onClick={(e) => e.stopPropagation()}
            {...dragListeners}
            {...dragAttributes}
          >
            <GripVertical size={15} />
          </button>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <Badge tone={priority.tone}>{priority.label}</Badge>
      </div>

      <div className="kanban-card-meta">
        <div className="kanban-card-info">
          {task.dueDate && (
            <span className={isOverdue ? "overdue-text" : undefined}>
              <Calendar size={12} /> {formatDate(task.dueDate)}
            </span>
          )}
          {(task._count?.comments ?? 0) > 0 && (
            <span>
              <MessageSquare size={12} /> {task._count.comments}
            </span>
          )}
        </div>
        {task.assignee && <Avatar name={task.assignee.name} src={task.assignee.avatarUrl} size="sm" />}
      </div>
    </>
  );
}

function DraggableKanbanCard({ task, canDrag, onSelect }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
    disabled: !canDrag,
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`kanban-card ${isDragging ? "dragging" : ""}`}
      onClick={() => onSelect(task)}
    >
      <KanbanCardContent
        task={task}
        canDrag={canDrag}
        dragListeners={listeners}
        dragAttributes={attributes}
      />
    </div>
  );
}

function KanbanColumn({ column, tasks, canDragTask, canCreateTask, onAddTask, onSelectTask }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div ref={setNodeRef} className={`kanban-column ${isOver ? "is-over" : ""}`}>
      <div className="kanban-column-header">
        <div className="kanban-column-title">
          <span>{column.title}</span>
          <span className="kanban-count">{tasks.length}</span>
        </div>
        {canCreateTask && (
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 26, height: 26 }}
            onClick={() => onAddTask(column.id)}
            aria-label={`Add task to ${column.title}`}
            title={`Add task to ${column.title}`}
          >
            <Plus size={15} />
          </button>
        )}
      </div>

      <div className="kanban-cards">
        {tasks.length === 0 ? (
          <div className="kanban-empty">Drop tasks here</div>
        ) : (
          tasks.map((task) => (
            <DraggableKanbanCard
              key={task.id}
              task={task}
              canDrag={canDragTask(task)}
              onSelect={onSelectTask}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({
  projectId,
  role,
  isArchived,
  onAddTask,
  onSelectTask,
  onBoardChanged,
  refreshKey = 0,
}) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState(null);

  const isManager = role === "ADMIN" || role === "PROJECT_MANAGER";
  const canCreateTask = !isArchived && ["ADMIN", "PROJECT_MANAGER", "DEVELOPER"].includes(role);

  const canDragTask = useCallback(
    (task) => {
      if (isArchived) return false;
      if (isManager) return true;
      return role === "DEVELOPER" && (task.assigneeId === user?.id || task.createdById === user?.id);
    },
    [isArchived, isManager, role, user?.id]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { tasks: items } = await taskService.listProjectTasks(projectId, {
        sort: "position",
        limit: 200,
      });
      setTasks(items);
    } catch (err) {
      toast.error(getApiError(err, "Unable to load Kanban board.").message);
    } finally {
      setLoading(false);
    }
  }, [projectId, toast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshKey]);

  // Real-time Socket.IO sync for this project board
  useEffect(() => {
    if (!socket || !projectId) return undefined;

    socket.emit("project:join", projectId);

    const onCreated = (task) => {
      setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev, task]));
    };
    const onUpdated = (task) => {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    };
    const onDeleted = ({ id }) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    };

    socket.on("task:created", onCreated);
    socket.on("task:updated", onUpdated);
    socket.on("task:moved", onUpdated);
    socket.on("task:deleted", onDeleted);

    return () => {
      socket.emit("project:leave", projectId);
      socket.off("task:created", onCreated);
      socket.off("task:updated", onUpdated);
      socket.off("task:moved", onUpdated);
      socket.off("task:deleted", onDeleted);
    };
  }, [socket, projectId]);

  function handleDragStart(event) {
    setActiveTask(event.active.data.current?.task || null);
  }

  async function handleDragEnd(event) {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTask = tasks.find((t) => t.id === active.id);
    const nextStatus = over.id;

    if (!draggedTask || !COLUMNS.some((c) => c.id === nextStatus)) return;
    if (draggedTask.status === nextStatus) return;

    // Optimistic UI update with rollback snapshot
    const previousTasks = tasks;
    const targetCount = tasks.filter((t) => t.status === nextStatus).length;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === draggedTask.id ? { ...t, status: nextStatus, position: targetCount } : t
      )
    );

    try {
      const updated = await taskService.updateTaskStatus(draggedTask.id, {
        status: nextStatus,
        position: targetCount,
      });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      onBoardChanged?.();
    } catch (err) {
      setTasks(previousTasks);
      toast.error(getApiError(err, "Could not move task. Reverted change.").message);
    }
  }

  if (loading) {
    return (
      <div className="empty-state" style={{ paddingTop: 64 }}>
        <div className="spinner" />
        <p className="text-sm text-secondary">Loading board...</p>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="kanban-board">
        {COLUMNS.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasks
              .filter((t) => t.status === column.id)
              .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))}
            canDragTask={canDragTask}
            canCreateTask={canCreateTask}
            onAddTask={onAddTask}
            onSelectTask={onSelectTask}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask && (
          <div className="kanban-card overlay">
            <KanbanCardContent task={activeTask} canDrag={false} isOverlay />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
