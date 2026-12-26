import { Modal } from "./Modal";
import { Button } from "./Button";

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Confirm action",
  message,
  confirmLabel = "Confirm",
  danger = true,
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} width={440}>
      <p className="text-sm text-secondary" style={{ marginBottom: 20, lineHeight: 1.55 }}>
        {message}
      </p>
      <div className="form-actions">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
