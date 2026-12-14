import React, { useEffect, useState } from "react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { api } from "../../services/api";

interface TrashItem {
  model: string;
  model_label: string;
  id: number;
  name: string;
  deleted_at: string;
  expires_at: string;
  days_remaining: number;
}

export const TrashPage: React.FC = () => {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [filterModel, setFilterModel] = useState("");
  const [loading, setLoading] = useState(true);
  const [permTarget, setPermTarget] = useState<TrashItem | null>(null);
  const [msg, setMsg] = useState("");

  const fetchTrash = async () => {
    setLoading(true);
    try {
      const res = await api.get("/auth/trash/");
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrash();
  }, []);

  const handleRestore = async (item: TrashItem) => {
    await api.post("/auth/trash/restore/", { model: item.model, id: item.id });
    setMsg(`Restored "${item.name}" successfully.`);
    fetchTrash();
  };

  const handlePermanentDelete = async () => {
    if (!permTarget) return;
    await api.post("/auth/trash/permanent-delete/", { model: permTarget.model, id: permTarget.id });
    setMsg(`Permanently deleted "${permTarget.name}".`);
    setPermTarget(null);
    fetchTrash();
  };

  const filtered = filterModel ? items.filter((i) => i.model === filterModel) : items;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="fw-bold text-navy mb-0">Trash / Recycle Bin</h4>
          <p className="text-muted small mb-0">
            Deleted items are kept for 10 days before automatic permanent removal.
          </p>
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: "auto" }}
          value={filterModel}
          onChange={(e) => setFilterModel(e.target.value)}
        >
          <option value="">All Types</option>
          <option value="itinerary">Itineraries</option>
          <option value="customer">Customers</option>
          <option value="employee">Employees</option>
          <option value="destination">Destinations</option>
          <option value="tourist_place">Tourist Places</option>
          <option value="hotel">Hotels</option>
          <option value="vehicle">Vehicles</option>
          <option value="restaurant">Restaurants</option>
          <option value="activity">Activities</option>
          <option value="package">Packages</option>
        </select>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}

      <div className="saas-card p-3">
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-navy" /></div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Deleted On</th>
                  <th>Auto-Deletes In</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={`${item.model}-${item.id}`}>
                    <td><span className="badge bg-light text-navy border">{item.model_label}</span></td>
                    <td className="fw-medium text-navy">{item.name}</td>
                    <td className="text-muted">{new Date(item.deleted_at).toLocaleString()}</td>
                    <td>
                      <span className={`badge ${item.days_remaining <= 2 ? "bg-danger" : "bg-warning text-dark"}`}>
                        {item.days_remaining} day(s) left
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        className="btn btn-sm btn-outline-success me-1"
                        onClick={() => handleRestore(item)}
                      >
                        <i className="bi bi-arrow-counterclockwise me-1" />
                        Restore
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => setPermTarget(item)}
                      >
                        <i className="bi bi-trash me-1" />
                        Delete Forever
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">Trash is empty.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        show={permTarget !== null}
        title="Permanently Delete"
        message={`Permanently delete "${permTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete Forever"
        onConfirm={handlePermanentDelete}
        onCancel={() => setPermTarget(null)}
      />
    </div>
  );
};
