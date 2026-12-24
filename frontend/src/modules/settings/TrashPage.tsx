import React, { useEffect, useState } from "react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomSelect } from "../../components/CustomSelect";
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
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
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
        <CustomSelect
          style={{ minWidth: 160 }}
          value={filterModel}
          placeholder="All Types"
          options={[
            { value: "", label: "All Types" },
            { value: "itinerary", label: "Itineraries" },
            { value: "customer", label: "Customers" },
            { value: "employee", label: "Employees" },
            { value: "destination", label: "Destinations" },
            { value: "tourist_place", label: "Tourist Places" },
            { value: "hotel", label: "Hotels" },
            { value: "vehicle", label: "Vehicles" },
            { value: "restaurant", label: "Restaurants" },
            { value: "activity", label: "Activities" },
            { value: "package", label: "Packages" },
          ]}
          onChange={(val) => setFilterModel(String(val))}
        />
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}

      <div className="saas-card p-3">
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-navy" /></div>
        ) : (
          <div className="table-responsive">
            {selectedKeys.length > 0 && (
              <div className="d-flex align-items-center justify-content-between bg-light border rounded-3 px-3 py-2 mb-2">
                <span className="small fw-semibold text-navy">{selectedKeys.length} item(s) selected</span>
                <div className="d-flex gap-2">
                  <button
                    className="btn btn-sm btn-success"
                    onClick={async () => {
                      const chosen = filtered.filter((i) => selectedKeys.includes(`${i.model}-${i.id}`));
                      let count = 0;
                      for (const i of chosen) {
                        try {
                          await api.post("/auth/trash/restore/", { model: i.model, id: i.id });
                          count++;
                        } catch {
                          // ignore already restored
                        }
                      }
                      setMsg(`Restored ${count} item(s).`);
                      setSelectedKeys([]);
                      fetchTrash();
                    }}
                  >
                    <i className="bi bi-arrow-counterclockwise me-1" /> Restore All ({selectedKeys.length})
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={async () => {
                      const chosen = filtered.filter((i) => selectedKeys.includes(`${i.model}-${i.id}`));
                      let count = 0;
                      for (const i of chosen) {
                        try {
                          await api.post("/auth/trash/permanent-delete/", { model: i.model, id: i.id });
                          count++;
                        } catch {
                          // ignore cascade-deleted or missing items
                        }
                      }
                      setMsg(`Permanently deleted ${count} item(s).`);
                      setSelectedKeys([]);
                      fetchTrash();
                    }}
                  >
                    <i className="bi bi-trash me-1" /> Delete All ({selectedKeys.length})
                  </button>
                </div>
              </div>
            )}
            <table className="table table-hover align-middle small mb-0" style={{ minWidth: 640 }}>
              <thead className="table-light">
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={filtered.length > 0 && filtered.every((i) => selectedKeys.includes(`${i.model}-${i.id}`))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedKeys(filtered.map((i) => `${i.model}-${i.id}`));
                        } else {
                          setSelectedKeys([]);
                        }
                      }}
                    />
                  </th>
                  <th className="text-nowrap">Type</th>
                  <th className="text-nowrap">Item</th>
                  <th className="text-nowrap d-none d-md-table-cell">Deleted On</th>
                  <th className="text-nowrap">Auto-Deletes In</th>
                  <th className="text-end text-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const key = `${item.model}-${item.id}`;
                  const isChecked = selectedKeys.includes(key);
                  return (
                  <tr key={key}>
                    <td>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={isChecked}
                        onChange={(e) => {
                          setSelectedKeys((prev) =>
                            e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                          );
                        }}
                      />
                    </td>
                    <td><span className="badge bg-light text-navy border">{item.model_label}</span></td>
                    <td className="fw-medium text-navy">{item.name}</td>
                    <td className="text-muted d-none d-md-table-cell">{new Date(item.deleted_at).toLocaleString()}</td>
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
                  );
                })}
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
