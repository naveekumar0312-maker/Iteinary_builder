import React, { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../services/api";
import type { TemplateItem } from "../../types";

const FALLBACK_COLORS: Record<string, { primary: string; accent: string; highlight: string; bg: string }> = {
  "editorial-navy": { primary: "#0F2342", accent: "#0D9488", highlight: "#C9A24D", bg: "#FAF9F6" },
  "coastal-teal": { primary: "#0B4F6C", accent: "#0D9488", highlight: "#D4A373", bg: "#F4FAFC" },
  "emerald-forest": { primary: "#133A2A", accent: "#15803D", highlight: "#D97706", bg: "#F6FAF7" },
  "royal-heritage": { primary: "#2D1B33", accent: "#9333EA", highlight: "#C59B27", bg: "#FDFBF7" },
  "modern-slate": { primary: "#1E293B", accent: "#2563EB", highlight: "#F59E0B", bg: "#F8FAFC" },
};

export const TemplatesPage: React.FC = () => {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("SUPER_ADMIN");
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<TemplateItem | null>(null);
  const [settingId, setSettingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "danger"; text: string } | null>(null);

  const fetchTemplates = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get("/templates/");
      setTemplates(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSetDefault = async (tpl: TemplateItem) => {
    setSettingId(tpl.id);
    setMessage(null);
    try {
      await api.post(`/templates/${tpl.id}/set-default/`, {});
      await fetchTemplates(true);
      setMessage({ type: "success", text: `"${tpl.name}" is now set as the default template.` });
    } catch (err: any) {
      setMessage({
        type: "danger",
        text: err.response?.data?.detail || "Failed to set default template.",
      });
    } finally {
      setSettingId(null);
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h4 className="fw-bold text-navy mb-0">Customer Website Templates</h4>
        <p className="text-muted small mb-0">
          Choose and manage presentation themes for public customer itineraries and PDFs
        </p>
      </div>

      {message && (
        <div className={`alert alert-${message.type} py-2 small`} role="alert">
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-navy" /></div>
      ) : (
        <div className="row g-4">
          {templates.map((tpl) => {
            const palette = {
              ...(FALLBACK_COLORS[tpl.slug] || FALLBACK_COLORS["editorial-navy"]),
              ...(tpl.config || {}),
            };
            return (
              <div key={tpl.id} className="col-md-6 col-lg-4">
                <div className="saas-card overflow-hidden h-100 d-flex flex-column">
                  <div
                    className="text-white p-4 text-center"
                    style={{ background: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)` }}
                  >
                    <i className="bi bi-layout-text-window-reverse display-5" style={{ color: palette.highlight }} />
                    <h5 className="fw-bold mt-2 mb-0">{tpl.name}</h5>
                    <small className="text-white-50">{tpl.slug}</small>
                  </div>
                  <div className="p-3 flex-grow-1 d-flex flex-column justify-content-between">
                    <div>
                      <p className="small text-muted mb-3">{tpl.description}</p>
                      <div className="d-flex align-items-center gap-2 mb-3">
                        <span className="small text-muted">Palette:</span>
                        {[palette.primary, palette.accent, palette.highlight, palette.bg].map((hex, i) => (
                          <span
                            key={i}
                            className="rounded-circle border"
                            title={hex}
                            style={{ width: 18, height: 18, backgroundColor: hex, display: "inline-block" }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                      <div className="d-flex align-items-center gap-2">
                        {tpl.is_default ? (
                          <span className="badge bg-success">Default Template</span>
                        ) : (
                          <span className="badge bg-light text-muted border">Available</span>
                        )}
                        <button type="button" className="btn btn-sm btn-outline-secondary py-0 px-2" onClick={() => setViewing(tpl)}>
                          <i className="bi bi-eye me-1" />View
                        </button>
                      </div>
                      {isAdmin && !tpl.is_default && (
                        <button
                          type="button"
                          className="btn btn-sm btn-navy"
                          disabled={settingId === tpl.id}
                          onClick={() => handleSetDefault(tpl)}
                        >
                          {settingId === tpl.id ? "Updating..." : "Set as Default"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {viewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">{viewing.name}</h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                <p className="text-muted">{viewing.description}</p>
                <div><strong>Slug:</strong> <code>{viewing.slug}</code></div>
                <div className="mt-2"><strong>Status:</strong> {viewing.is_default ? "Default Template" : "Active"}</div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                {isAdmin && !viewing.is_default && (
                  <button type="button" className="btn btn-navy btn-sm" onClick={() => { const t = viewing; setViewing(null); handleSetDefault(t); }}>
                    Set as Default
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
