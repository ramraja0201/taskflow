import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Modal } from "../common/Modal";
import { Input } from "../common/Input";
import { Button } from "../common/Button";
import { getApiError } from "../../services/api";

function toDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export function TaskFormModal({
  open,
  onClose,
  onSubmit,
  members = [],
  initialTask = null,
  defaultStatus = "TODO",
  canReassign = true,
}) {
  const isEditing = Boolean(initialTask);

  const [form, setForm] = useState({
    title: "",
    description: "",
    status: defaultStatus,
    priority: "MEDIUM",
    dueDate: "",
    assigneeId: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      title: initialTask?.title || "",
      description: initialTask?.description || "",
      status: initialTask?.status || defaultStatus,
      priority: initialTask?.priority || "MEDIUM",
      dueDate: toDateInput(initialTask?.dueDate),
      assigneeId: initialTask?.assigneeId || "",
    });
    setErrors({});
    setFormError("");
  }, [open, initialTask, defaultStatus]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        priority: form.priority,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      };
      if (!isEditing || canReassign) {
        payload.assigneeId = form.assigneeId || null;
      }
      await onSubmit(payload);
      onClose();
    } catch (err) {
      const parsed = getApiError(err, "Unable to save task.");
      setErrors(parsed.fieldErrors);
      setFormError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit task" : "Create task"}
      subtitle={isEditing ? "Update task details, status, or deadline." : "Add a new task to this project."}
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{formError}</span>
          </div>
        )}

        <Input
          label="Task title"
          name="title"
          placeholder="e.g., Build Kanban status endpoint"
          value={form.title}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          error={errors.title}
          required
        />

        <div className="field">
          <label className="field-label" htmlFor="task-desc">
            Description
          </label>
          <textarea
            id="task-desc"
            className="textarea"
            placeholder="Add context, acceptance criteria, or links..."
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>

        <div className="form-row-2">
          <div className="field">
            <label className="field-label" htmlFor="task-status">
              Status
            </label>
            <select
              id="task-status"
              className="select"
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-priority">
              Priority
            </label>
            <select
              id="task-priority"
              className="select"
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <Input
            label="Due date (optional)"
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
            error={errors.dueDate}
          />

          <div className="field">
            <label className="field-label" htmlFor="task-assignee">
              Assignee
            </label>
            <select
              id="task-assignee"
              className="select"
              value={form.assigneeId}
              disabled={isEditing && !canReassign}
              onChange={(e) => setForm((p) => ({ ...p, assigneeId: e.target.value }))}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.user.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? "Save changes" : "Create task"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
