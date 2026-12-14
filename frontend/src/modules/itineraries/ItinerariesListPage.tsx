import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomSelect } from "../../components/CustomSelect";
import { api, downloadBlob, formatINR } from "../../services/api";

export const ItinerariesListPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pdfPages, setPdfPages] = useState<"auto" | "1" | "2" | "3">("auto");
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [handoverItem, setHandoverItem] = useState<any | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [handoverEmpId, setHandoverEmpId] = useState<string>("");
  const [handoverSaving, setHandoverSaving] = useState(false);
  const navigate = useNavigate();

  const openHandover = async (it: any) => {
    setHandoverItem(it);
    setHandoverEmpId(it.followup_person ? String(it.followup_person) : "");
    if (employees.length === 0) {
      try {
        const res = await api.get("/employees/");
        setEmployees(res.data.results || res.data || []);
      } catch {
        setEmployees([]);
      }
    }
  };

  const confirmHandover = async () => {
    if (!handoverItem || !handoverEmpId) return;
    setHandoverSaving(true);
    try {
      await api.post(`/itineraries/${handoverItem.id}/handover/`, { employee_id: Number(handoverEmpId) });
      setHandoverItem(null);
      fetchList();
    } finally {
      setHandoverSaving(false);
    }
  };

  const fetchList = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get("/itineraries/", { params });
      setItems(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchList, 250);
    return () => clearTimeout(t);
  }, [search, statusFilter]);

  const handleDownloadPDF = async (it: any) => {
    const res = await api.get(`/pdf/internal/${it.id}/`, {
      params: { pages: pdfPages },
      responseType: "blob",
    });
    const suffix = pdfPages === "auto" ? "" : `_${pdfPages}page`;
    downloadBlob(res.data, `${it.itinerary_code}_itinerary${suffix}.pdf`);
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await api.delete(`/itineraries/${deleteId}/`);
    setDeleteId(null);
    fetchList();
  };

  const handleDuplicate = async (it: any) => {
    const res = await api.post(`/itineraries/${it.id}/duplicate/`, {});
    navigate(`/itineraries/${res.data.id}/edit`);
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold text-navy mb-0">Itineraries</h4>
          <p className="text-muted small mb-0">Create, customize, preview, and publish customer travel proposals</p>
        </div>
        <button className="btn btn-navy btn-sm" onClick={() => navigate("/itineraries/new")}>
          <i className="bi bi-plus-lg me-1" /> Create New Itinerary
        </button>
      </div>

      <div className="saas-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-md-6">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search by code, title, customer, mobile, or destination..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-3">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div className="col-md-3">
            <select
              className="form-select form-select-sm"
              value={pdfPages}
              onChange={(e) => setPdfPages(e.target.value as any)}
              title="PDF Page Layout"
            >
              <option value="auto">PDF: Auto Pages</option>
              <option value="1">PDF: Single Page (1P)</option>
              <option value="2">PDF: Double Page (2P)</option>
              <option value="3">PDF: Triple Page (3P)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="saas-card p-3">
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-navy" /></div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Code</th>
                  <th>Trip Title &amp; Destination</th>
                  <th>Customer</th>
                  <th>Duration</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} style={{ cursor: "pointer" }} onClick={() => navigate(`/itineraries/${it.id}/edit`)}>
                    <td className="fw-semibold text-navy">
                      {it.itinerary_code}
                      {it.current_version > 0 && (
                        <div className="text-muted" style={{ fontSize: "0.7rem" }}>v{it.current_version}</div>
                      )}
                    </td>
                    <td>
                      <button type="button" className="app-link-btn" onClick={() => setViewing(it)}>
                        {it.title}
                      </button>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{it.destination_name || "-"}</div>
                    </td>
                    <td>
                      <div>{it.customer_name}</div>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{it.customer_mobile}</div>
                    </td>
                    <td>{it.number_of_nights}N / {it.number_of_days}D</td>
                    <td className="fw-semibold">{formatINR(it.final_total)}</td>
                    <td>
                      <span className={`badge ${it.status === "PUBLISHED" ? "bg-success" : "bg-warning text-dark"}`}>
                        {it.status}
                      </span>
                    </td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="d-inline-flex align-items-center gap-1">
                        <button className="btn btn-outline-secondary" title="View Details" onClick={() => setViewing(it)}>
                          <i className="bi bi-eye" />
                        </button>
                        <button className="btn btn-outline-primary" title="Edit in Builder" onClick={() => navigate(`/itineraries/${it.id}/edit`)}>
                          <i className="bi bi-pencil" />
                        </button>
                        <button className="btn btn-outline-info" title="Duplicate as New Draft" onClick={() => handleDuplicate(it)}>
                          <i className="bi bi-copy" />
                        </button>
                        <button className="btn btn-outline-warning" title="Handover to Employee" onClick={() => openHandover(it)}>
                          <i className="bi bi-arrow-left-right" />
                        </button>
                        <button className="btn btn-outline-dark" title="Download PDF" onClick={() => handleDownloadPDF(it)}>
                          <i className="bi bi-file-earmark-pdf" />
                        </button>
                        {it.active_share_token && (
                          <button className="btn btn-outline-success" title="Open Public Link" onClick={() => window.open(`/t/${it.active_share_token}`, "_blank")}>
                            <i className="bi bi-box-arrow-up-right" />
                          </button>
                        )}
                        <button className="btn btn-outline-danger" title="Delete" onClick={() => setDeleteId(it.id)}>
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-muted py-4">No itineraries found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {handoverItem && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">Handover Itinerary</h6>
                <button type="button" className="btn-close" onClick={() => setHandoverItem(null)} />
              </div>
              <div className="modal-body">
                <p className="small text-muted mb-3">
                  Transfer <strong>{handoverItem.title}</strong> to another employee for follow-up.
                </p>
                <label className="form-label small fw-medium">Select Employee</label>
                <CustomSelect
                  size="sm"
                  placeholder="Choose Employee"
                  value={handoverEmpId}
                  options={employees.map((e: any) => ({
                    value: String(e.id),
                    label: `${e.full_name || `${e.first_name || ""} ${e.last_name || ""}`.trim() || e.email || e.employee_code} (${e.employee_code})`,
                  }))}
                  onChange={(val) => setHandoverEmpId(String(val))}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-light" onClick={() => setHandoverItem(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={!handoverEmpId || handoverSaving}
                  onClick={confirmHandover}
                >
                  {handoverSaving ? "Handing over..." : "Confirm Handover"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {viewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">
                  <i className="bi bi-map me-2 text-teal" />
                  {viewing.itinerary_code} &mdash; {viewing.title}
                </h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                <div className="row g-2">
                  <div className="col-6"><strong>Customer:</strong> {viewing.customer_name}</div>
                  <div className="col-6"><strong>Mobile:</strong> {viewing.customer_mobile}</div>
                  <div className="col-6"><strong>Destination:</strong> {viewing.destination_name || "-"}</div>
                  <div className="col-6"><strong>Duration:</strong> {viewing.number_of_nights}N / {viewing.number_of_days}D</div>
                  <div className="col-6"><strong>Travellers:</strong> {viewing.adults} Adults{viewing.children ? `, ${viewing.children} Child` : ""}</div>
                  <div className="col-6"><strong>Total Cost:</strong> {formatINR(viewing.final_total)}</div>
                  <div className="col-6"><strong>Status:</strong> <span className={`badge ${viewing.status === "PUBLISHED" ? "bg-success" : "bg-warning text-dark"}`}>{viewing.status}</span></div>
                  <div className="col-6"><strong>Advisor:</strong> {viewing.followup_employee_name || "-"}</div>
                  {viewing.active_share_token && (
                    <div className="col-12 mt-2">
                      <strong>Public Link:</strong>{" "}
                      <a href={`/t/${viewing.active_share_token}`} target="_blank" rel="noreferrer">
                        {window.location.origin}/t/{viewing.active_share_token}
                      </a>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => handleDownloadPDF(viewing)}>Download PDF</button>
                <button type="button" className="btn btn-navy btn-sm" onClick={() => { const id = viewing.id; setViewing(null); navigate(`/itineraries/${id}/edit`); }}>Open in Builder</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        show={deleteId !== null}
        title="Delete Itinerary"
        message="Are you sure you want to delete this itinerary?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
