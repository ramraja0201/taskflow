import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { notificationService } from "../services/notificationService";
import { getApiError } from "../services/api";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import { formatRelativeTime } from "../utils/formatUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";

export function NotificationsPage() {
  const toast = useToast();
  const { setUnreadCount } = useSocket();

  const [notifications, setNotifications] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await notificationService.listNotifications({
        ...(unreadOnly ? { unreadOnly: "true" } : {}),
        limit: 50,
      });
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    } catch (err) {
      setError(getApiError(err, "Unable to load notifications.").message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  async function handleMarkRead(id) {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        unreadOnly ? prev.filter((n) => n.id !== id) : prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (err) {
      toast.error(getApiError(err, "Could not update notification.").message);
    }
  }

  async function handleMarkAllRead() {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => (unreadOnly ? [] : prev.map((n) => ({ ...n, isRead: true }))));
      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(getApiError(err, "Could not mark all as read.").message);
    }
  }

  async function handleDelete(item) {
    try {
      await notificationService.deleteNotification(item.id);
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      if (!item.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (err) {
      toast.error(getApiError(err, "Could not delete notification.").message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>Notifications</h1>
          <p>Real-time updates for task assignments, comments, and project invites.</p>
        </div>
        <Button variant="secondary" onClick={handleMarkAllRead}>
          <CheckCheck size={15} /> Mark all read
        </Button>
      </div>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Notification filter">
          <button type="button" className={!unreadOnly ? "active" : ""} onClick={() => setUnreadOnly(false)}>
            All
          </button>
          <button type="button" className={unreadOnly ? "active" : ""} onClick={() => setUnreadOnly(true)}>
            Unread only
          </button>
        </div>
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
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? "You're all caught up" : "No notifications yet"}
            description="Assignments, comments, status changes, and invites will show up here in real time."
          />
        ) : (
          <div>
            {notifications.map((item) => (
              <div key={item.id} className={`notification-item ${item.isRead ? "" : "unread"}`}>
                <div style={{ display: "flex", gap: 10, minWidth: 0, flex: 1 }}>
                  {!item.isRead && <span className="notification-dot" aria-label="Unread" />}
                  <div style={{ minWidth: 0 }}>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <p className="text-sm text-secondary" style={{ marginTop: 2 }}>
                      {item.message}
                    </p>
                    <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                      {formatRelativeTime(item.createdAt)}
                      {item.project && (
                        <>
                          {" · "}
                          <Link
                            to={
                              item.taskId
                                ? `/projects/${item.project.id}?taskId=${item.taskId}`
                                : `/projects/${item.project.id}`
                            }
                          >
                            {item.task ? `${item.project.name} / ${item.task.title}` : item.project.name}
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                  {!item.isRead && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleMarkRead(item.id)}
                      aria-label="Mark as read"
                      title="Mark as read"
                    >
                      <Check size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => handleDelete(item)}
                    aria-label="Delete notification"
                    title="Delete"
                    style={{ color: "var(--danger-text)" }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
