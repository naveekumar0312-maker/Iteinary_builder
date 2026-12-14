import React, { useState } from "react";
import { api, downloadBlob } from "../services/api";

interface ExcelImportModalProps {
  module: string;
  title: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  module,
  title,
  onClose,
  onSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  const handleDownloadTemplate = async () => {
    const res = await api.get(`/imports/template/${module}/`, { responseType: "blob" });
    downloadBlob(res.data, `${module}_template.xlsx`);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("module", module);
    formData.append("file", file);
    try {
      const res = await api.post("/imports/upload/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(res.data);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Import failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h6 className="modal-title fw-bold text-navy">
              <i className="bi bi-file-earmark-excel text-success me-2" />
              Bulk Import {title}
            </h6>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>
          <form onSubmit={handleUpload}>
            <div className="modal-body">
              <p className="small text-muted">
                Upload an <code>.xlsx</code> Excel file. Duplicate entries are automatically skipped.
              </p>
              <button
                type="button"
                className="btn btn-sm btn-outline-teal border mb-3"
                onClick={handleDownloadTemplate}
              >
                <i className="bi bi-download me-1" /> Download Sample Excel Template
              </button>

              {error && <div className="alert alert-danger small py-2">{error}</div>}

              <div className="mb-3">
                <label className="form-label small fw-medium">Select Excel File (.xlsx)</label>
                <input
                  type="file"
                  accept=".xlsx,.xlsm"
                  className="form-control"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  required
                />
              </div>

              {result && (
                <div className="alert alert-light border small">
                  <div className="fw-semibold text-navy mb-1">Import Summary</div>
                  <div>Total Rows: {result.total_rows}</div>
                  <div className="text-success">Created: {result.created_count}</div>
                  <div className="text-warning">Skipped (Duplicates): {result.skipped_count}</div>
                  <div className="text-danger">Errors: {result.error_count}</div>
                  {result.errors?.length > 0 && (
                    <ul className="mt-2 mb-0 ps-3 text-danger">
                      {result.errors.slice(0, 10).map((er: any, idx: number) => (
                        <li key={idx}>
                          Row {er.row}: {er.error}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
                Close
              </button>
              <button type="submit" className="btn btn-navy btn-sm" disabled={loading || !file}>
                {loading ? "Importing..." : "Upload & Import"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
