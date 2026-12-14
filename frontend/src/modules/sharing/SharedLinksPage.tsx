import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, downloadBlob } from "../../services/api";
import type { SharedLinkItem } from "../../types";

export const SharedLinksPage: React.FC = () => {
  const [links, setLinks] = useState<SharedLinkItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [viewing, setViewing] = useState<SharedLinkItem | null>(null);
  const [pdfPages, setPdfPages] = useState<"auto" | "1" | "2" | "3">("auto");
  const navigate = useNavigate();

  const fetchLinks = async () => {
    setLoading(true);
    try {
      const res = await api.get("/sharing/links/", { params: search ? { search } : {} });
      setLinks(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchLinks, 250);
    return () => clearTimeout(t);
  }, [search]);

  const copyLink = (link: SharedLinkItem) => {
    const url = `${window.location.origin}/t/${link.token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareWhatsApp = (link: SharedLinkItem) => {
    const url = `${window.location.origin}/t/${link.token}`;
    const text = `Hello ${link.customer_name}, please view your travel itinerary for ${link.destination_name}: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const downloadPDF = async (link: SharedLinkItem) => {
    const res = await api.get(`/pdf/public/${link.token}/`, {
      params: { pages: pdfPages },
      responseType: "blob",
    });
    const suffix = pdfPages === "auto" ? "" : `_${pdfPages}page`;
    downloadBlob(res.data, `${link.itinerary_code}_itinerary${suffix}.pdf`);
  };

  const toggleStatus = async (link: SharedLinkItem) => {
    await api.post(`/sharing/links/${link.id}/${link.status === "ACTIVE" ? "disable" : "enable"}/`);
    fetchLinks();
  };

  const extendExpiry = async (link: SharedLinkItem) => {
    await api.post(`/sharing/links/${link.id}/extend-expiry/`, { days: 30 });
    fetchLinks();
  };

  const republish = async (link: SharedLinkItem) => {
    await api.post(`/itineraries/${link.itinerary}/publish/`, { confirm_warnings: true });
    fetchLinks();
  };

  return (
    <div>
      <div className="mb-4">
        <h4 className="fw-bold text-navy mb-0">Shared Links</h4>
        <p className="text-muted small mb-0">Track customer views, share via WhatsApp, or manage link expiry</p>
      </div>

      <div className="saas-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search by itinerary code, customer, or destination..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select form-select-sm"
              value={pdfPages}
              onChange={(e) => setPdfPages(e.target.value as any)}
            >
              <option value="auto">PDF Layout: Auto Pages</option>
              <option value="1">PDF Layout: Single Page (1P)</option>
              <option value="2">PDF Layout: Double Page (2P)</option>
              <option value="3">PDF Layout: Triple Page (3P)</option>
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
                  <th>Itinerary ID</th>
                  <th>Customer &amp; Destination</th>
                  <th>Published</th>
                  <th>Status</th>
                  <th>Expiry</th>
                  <th>Views</th>
                  <th>Last Viewed</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <button type="button" className="app-link-btn" onClick={() => setViewing(l)}>
                        {l.itinerary_code}
                      </button>
                    </td>
                    <td>
                      <div className="fw-medium">{l.customer_name}</div>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{l.destination_name}</div>
                    </td>
                    <td>{new Date(l.published_at).toLocaleDateString()}</td>
                    <td>
                      <span className={`badge ${l.status === "ACTIVE" ? "bg-success" : "bg-secondary"}`}>
                        {l.status}
                      </span>
                    </td>
                    <td>{l.expires_at ? new Date(l.expires_at).toLocaleDateString() : "No Expiry"}</td>
                    <td>
                      <span className="fw-semibold">{l.total_views}</span>
                      <span className="text-muted ms-1" style={{ fontSize: "0.72rem" }}>({l.unique_views} uniq)</span>
                    </td>
                    <td>
                      {l.last_viewed_at ? (
                        <div>
                          <div className="fw-medium text-dark" style={{ fontSize: "0.85rem" }}>
                            {new Date(l.last_viewed_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                          </div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {new Date(l.last_viewed_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-1">
                        <button className="btn btn-outline-secondary" title="Preview" onClick={() => navigate(`/t/${l.token}`)}>
                          <i className="bi bi-eye" />
                        </button>
                        <button className="btn btn-outline-primary" title="Copy Link" onClick={() => copyLink(l)}>
                          <i className={`bi ${copiedId === l.id ? "bi-check2" : "bi-clipboard"}`} />
                        </button>
                        <button className="btn btn-outline-success" title="WhatsApp" onClick={() => shareWhatsApp(l)}>
                          <i className="bi bi-whatsapp" />
                        </button>
                        <button className="btn btn-outline-dark" title="Download PDF" onClick={() => downloadPDF(l)}>
                          <i className="bi bi-file-earmark-pdf" />
                        </button>
                        <button className="btn btn-outline-warning" title="Extend 30d" onClick={() => extendExpiry(l)}>
                          <i className="bi bi-calendar-plus" />
                        </button>
                        <button className="btn btn-outline-info" title="Republish" onClick={() => republish(l)}>
                          <i className="bi bi-arrow-repeat" />
                        </button>
                        <button className="btn btn-outline-danger" title={l.status === "ACTIVE" ? "Disable" : "Enable"} onClick={() => toggleStatus(l)}>
                          <i className={`bi ${l.status === "ACTIVE" ? "bi-slash-circle" : "bi-check-circle"}`} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {links.length === 0 && (
                  <tr><td colSpan={8} className="text-center text-muted py-4">No shared links generated yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {viewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">Shared Link &mdash; {viewing.itinerary_code}</h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                <div className="mb-2"><strong>Customer:</strong> {viewing.customer_name}</div>
                <div className="mb-2"><strong>Destination:</strong> {viewing.destination_name}</div>
                <div className="mb-2">
                  <strong>Public URL:</strong>{" "}
                  <a href={`/t/${viewing.token}`} target="_blank" rel="noreferrer">
                    {window.location.origin}/t/{viewing.token}
                  </a>
                </div>
                <div className="mb-2"><strong>Views:</strong> {viewing.total_views} total ({viewing.unique_views} unique)</div>
                <div><strong>Status:</strong> {viewing.status}</div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                <button type="button" className="btn btn-outline-success btn-sm" onClick={() => shareWhatsApp(viewing)}>WhatsApp</button>
                <button type="button" className="btn btn-navy btn-sm" onClick={() => window.open(`/t/${viewing.token}`, "_blank")}>Open Link</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
