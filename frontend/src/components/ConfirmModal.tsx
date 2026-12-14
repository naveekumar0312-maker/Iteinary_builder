import React from "react";

interface ConfirmModalProps {
  show: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  show,
  title = "Confirm Action",
  message,
  confirmLabel = "Delete",
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!show) return null;

  return (
    <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} style={{ zIndex: 1060 }}>
      <div className="modal-dialog modal-dialog-centered modal-sm">
        <div className="modal-content border-0 shadow">
          <div className="modal-header border-0 pb-0">
            <h6 className="modal-title fw-bold text-navy d-flex align-items-center gap-2">
              <i className="bi bi-exclamation-triangle-fill text-danger" />
              {title}
            </h6>
            <button type="button" className="btn-close" onClick={onCancel} disabled={loading} />
          </div>
          <div className="modal-body small text-muted pt-2">{message}</div>
          <div className="modal-footer border-0 pt-0">
            <button type="button" className="btn btn-light btn-sm" onClick={onCancel} disabled={loading}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger btn-sm px-3" onClick={onConfirm} disabled={loading}>
              {loading ? "Please wait..." : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
