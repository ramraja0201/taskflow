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

export function ProjectFormModal({ open, onClose, onSubmit, initialProject = null }) {
  const isEditing = Boolean(initialProject);

  const [form, setForm] = useState({
    name: "",
    description: "",
    status: "PLANNING",
    deadline: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: initialProject?.name || "",
      description: initialProject?.description || "",
      status:
        initialProject?.status && initialProject.status !== "ARCHIVED"
          ? initialProject.status
          : "PLANNING",
      deadline: toDateInput(initialProject?.deadline),
    });
    setErrors({});
    setFormError("");
  }, [open, initialProject]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        status: form.status,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      const parsed = getApiError(err, "Unable to save project.");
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
      title={isEditing ? "Edit project" : "Create project"}
      subtitle={
        isEditing
          ? "Update project details, timeline, and status."
          : "Set up a new workspace to organize tasks and collaborate with your team."
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{formError}</span>
          </div>
        )}

        <Input
          label="Project name"
          name="name"
          placeholder="e.g., Customer Portal Redesign"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          error={errors.name}
          required
        />

        <div className="field">
          <label className="field-label" htmlFor="project-desc">
            Description
          </label>
          <textarea
            id="project-desc"
            className="textarea"
            placeholder="Outline the scope, goals, and key deliverables..."
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>

        <div className="form-row-2">
          <div className="field">
            <label className="field-label" htmlFor="project-status">
              Status
            </label>
            <select
              id="project-status"
              className="select"
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <Input
            label="Deadline (optional)"
            name="deadline"
            type="date"
            value={form.deadline}
            onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
            error={errors.deadline}
          />
        </div>

        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? "Save changes" : "Create project"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
