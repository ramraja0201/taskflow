import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Modal } from "../common/Modal";
import { Input } from "../common/Input";
import { Button } from "../common/Button";
import { getApiError } from "../../services/api";

export function AddMemberModal({ open, onClose, onSubmit, actorRole }) {
  const [form, setForm] = useState({
    email: "",
    role: "DEVELOPER",
    responsibility: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ email: "", role: "DEVELOPER", responsibility: "" });
    setErrors({});
    setFormError("");
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      await onSubmit({
        email: form.email.trim(),
        role: form.role,
        responsibility: form.responsibility.trim() || null,
      });
      onClose();
    } catch (err) {
      const parsed = getApiError(err, "Unable to add team member.");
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
      title="Add team member"
      subtitle="Invite an existing TaskFlow user to collaborate on this project."
      width={460}
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{formError}</span>
          </div>
        )}

        <Input
          label="User email"
          name="email"
          type="email"
          placeholder="teammate@taskflow.dev"
          value={form.email}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          error={errors.email}
          required
        />

        <div className="field">
          <label className="field-label" htmlFor="member-role">
            Project role
          </label>
          <select
            id="member-role"
            className="select"
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
          >
            {actorRole === "ADMIN" && <option value="ADMIN">Admin</option>}
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="DEVELOPER">Developer</option>
            <option value="VIEWER">Viewer</option>
          </select>
        </div>

        <Input
          label="Responsibility (optional)"
          name="responsibility"
          placeholder="e.g., Backend API, QA, UI Design"
          value={form.responsibility}
          onChange={(e) => setForm((p) => ({ ...p, responsibility: e.target.value }))}
          error={errors.responsibility}
        />

        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Add member
          </Button>
        </div>
      </form>
    </Modal>
  );
}
