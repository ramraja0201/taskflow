import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Pencil, Send, Trash2, X } from "lucide-react";
import { commentService } from "../../services/commentService";
import { taskService } from "../../services/taskService";
import { getApiError } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import { TASK_PRIORITY_META } from "../../utils/constants";
import { formatDate, formatRelativeTime } from "../../utils/formatUtils";
import { Avatar } from "../common/Avatar";
import { Badge } from "../common/Badge";
import { Button } from "../common/Button";
import { ConfirmDialog } from "../common/ConfirmDialog";

export function TaskDetailDrawer({
  task,
  role,
  isArchived,
  onClose,
  onEditTask,
  onTaskUpdated,
  onTaskDeleted,
}) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingContent, setEditingContent] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

  // Close drawer on Escape key
  useEffect(() => {
    if (!task) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && !confirmDeleteOpen) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [task, confirmDeleteOpen, onClose]);

  const isManager = role === "ADMIN" || role === "PROJECT_MANAGER";
  const canModifyTask =
    !isArchived &&
    task &&
    (isManager ||
      (role === "DEVELOPER" && (task.assigneeId === user?.id || task.createdById === user?.id)));
  const canComment = !isArchived && role !== "VIEWER";

  const loadComments = useCallback(async () => {
    if (!task?.id) return;
    setLoadingComments(true);
    try {
      const items = await commentService.listComments(task.id);
      setComments(items);
    } catch (err) {
      toast.error(getApiError(err, "Unable to load comments.").message);
    } finally {
      setLoadingComments(false);
    }
  }, [task?.id, toast]);

  useEffect(() => {
    loadComments();
    setNewComment("");
    setEditingCommentId(null);
  }, [loadComments]);

  // Listen for real-time comment events on this task
  useEffect(() => {
    if (!socket || !task?.id) return undefined;

    const onCreated = (comment) => {
      if (comment.taskId !== task.id) return;
      setComments((prev) => (prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]));
    };
    const onUpdated = (comment) => {
      if (comment.taskId !== task.id) return;
      setComments((prev) => prev.map((c) => (c.id === comment.id ? comment : c)));
    };
    const onDeleted = ({ id, taskId }) => {
      if (taskId !== task.id) return;
      setComments((prev) => prev.filter((c) => c.id !== id));
    };

    socket.on("comment:created", onCreated);
    socket.on("comment:updated", onUpdated);
    socket.on("comment:deleted", onDeleted);

    return () => {
      socket.off("comment:created", onCreated);
      socket.off("comment:updated", onUpdated);
      socket.off("comment:deleted", onDeleted);
    };
  }, [socket, task?.id]);

  if (!task) return null;

  const priorityMeta = TASK_PRIORITY_META[task.priority] || TASK_PRIORITY_META.MEDIUM;

  async function handleStatusChange(nextStatus) {
    try {
      const updated = await taskService.updateTaskStatus(task.id, {
        status: nextStatus,
        position: task.position ?? 0,
      });
      toast.success("Status updated");
      onTaskUpdated?.(updated);
    } catch (err) {
      toast.error(getApiError(err, "Could not update task status.").message);
    }
  }

  async function handleDeleteTask() {
    setDeletingTask(true);
    try {
      await taskService.deleteTask(task.id);
      toast.success("Task deleted");
      setConfirmDeleteOpen(false);
      onTaskDeleted?.(task.id);
      onClose();
    } catch (err) {
      toast.error(getApiError(err, "Could not delete task.").message);
    } finally {
      setDeletingTask(false);
    }
  }

  async function handlePostComment(event) {
    event.preventDefault();
    const content = newComment.trim();
    if (!content) return;
    setPosting(true);
    try {
      const created = await commentService.createComment(task.id, content);
      setComments((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setNewComment("");
    } catch (err) {
      toast.error(getApiError(err, "Could not post comment.").message);
    } finally {
      setPosting(false);
    }
  }

  async function handleSaveCommentEdit(commentId) {
    const content = editingContent.trim();
    if (!content) return;
    try {
      const updated = await commentService.updateComment(commentId, content);
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      setEditingCommentId(null);
      setEditingContent("");
      toast.success("Comment updated");
    } catch (err) {
      toast.error(getApiError(err, "Could not update comment.").message);
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      await commentService.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast.success("Comment deleted");
    } catch (err) {
      toast.error(getApiError(err, "Could not delete comment.").message);
    }
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={task.title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer-panel">
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontSize: 17, lineHeight: 1.35 }}>{task.title}</h2>
            <p className="text-xs text-muted" style={{ marginTop: 4 }}>
              Created {formatRelativeTime(task.createdAt)} by {task.createdBy?.name || "member"}
            </p>
          </div>
          <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
            {canModifyTask && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => onEditTask?.(task)}
                aria-label="Edit task"
              >
                <Pencil size={15} />
              </button>
            )}
            {isManager && !isArchived && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete task"
                style={{ color: "var(--danger-text)" }}
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Close drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          <div className="drawer-meta-grid">
            <div>
              <div className="drawer-meta-label">Status</div>
              {canModifyTask ? (
                <select
                  className="select inline-select"
                  value={task.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              ) : (
                <Badge tone="neutral">{task.status.replace("_", " ")}</Badge>
              )}
            </div>

            <div>
              <div className="drawer-meta-label">Priority</div>
              <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
            </div>

            <div>
              <div className="drawer-meta-label">Assignee</div>
              {task.assignee ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                  <Avatar name={task.assignee.name} src={task.assignee.avatarUrl} size="sm" />
                  <span className="text-sm font-medium">{task.assignee.name}</span>
                </span>
              ) : (
                <span className="text-sm text-muted">Unassigned</span>
              )}
            </div>

            <div>
              <div className="drawer-meta-label">Due Date</div>
              <span className="text-sm font-medium">{formatDate(task.dueDate)}</span>
            </div>
          </div>

          <div>
            <h3 style={{ marginBottom: 6 }}>Description</h3>
            <p className="text-sm text-secondary" style={{ whiteSpace: "pre-wrap" }}>
              {task.description || "No description provided."}
            </p>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 12 }}>
              <MessageSquare size={15} />
              <h3>Comments ({comments.length})</h3>
            </div>

            {loadingComments ? (
              <div className="empty-state" style={{ padding: 20 }}>
                <div className="spinner spinner-sm" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-muted" style={{ marginBottom: 14 }}>
                No comments yet. Start the discussion below.
              </p>
            ) : (
              <div className="comments-list" style={{ marginBottom: 14 }}>
                {comments.map((comment) => {
                  const isAuthor = comment.authorId === user?.id;
                  const canDelete = !isArchived && (isAuthor || isManager);
                  const canEdit = !isArchived && isAuthor;

                  return (
                    <div key={comment.id} className="comment-item">
                      <Avatar name={comment.author?.name} src={comment.author?.avatarUrl} size="sm" />
                      <div className="comment-body">
                        <div className="comment-head">
                          <div>
                            <span className="text-sm font-semibold">{comment.author?.name}</span>{" "}
                            <span className="text-xs text-muted">
                              {formatRelativeTime(comment.createdAt)}
                              {comment.editedAt ? " · edited" : ""}
                            </span>
                          </div>
                          {(canEdit || canDelete) && (
                            <div style={{ display: "flex", gap: 2 }}>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon"
                                  style={{ width: 24, height: 24 }}
                                  onClick={() => {
                                    setEditingCommentId(comment.id);
                                    setEditingContent(comment.content);
                                  }}
                                  aria-label="Edit comment"
                                >
                                  <Pencil size={12} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon"
                                  style={{ width: 24, height: 24, color: "var(--danger-text)" }}
                                  onClick={() => handleDeleteComment(comment.id)}
                                  aria-label="Delete comment"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {editingCommentId === comment.id ? (
                          <div className="comment-form">
                            <textarea
                              className="textarea"
                              style={{ minHeight: 64 }}
                              value={editingContent}
                              onChange={(e) => setEditingContent(e.target.value)}
                            />
                            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditingCommentId(null)}
                              >
                                Cancel
                              </Button>
                              <Button size="sm" onClick={() => handleSaveCommentEdit(comment.id)}>
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="comment-text">{comment.content}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {canComment && (
              <form className="comment-form" onSubmit={handlePostComment}>
                <textarea
                  className="textarea"
                  style={{ minHeight: 72 }}
                  placeholder="Write a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button type="submit" size="sm" loading={posting} disabled={!newComment.trim()}>
                    <Send size={13} /> Post comment
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteTask}
        title="Delete task"
        message={`Permanently delete "${task.title}" and all of its comments?`}
        confirmLabel="Delete task"
        loading={deletingTask}
      />
    </div>
  );
}
