import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { api, formatINR } from "../../services/api";

interface DashboardData {
  total_itineraries: number;
  draft_itineraries: number;
  published_itineraries: number;
  total_customers: number;
  total_link_views: number;
  recent_itineraries: any[];
  monthly_reports: { month: string; total: number; published: number; draft: number }[];
  employee_activity: any[];
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/reports/dashboard/")
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-navy" />
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Itineraries",
      value: data?.total_itineraries ?? 0,
      icon: "bi-map-fill",
      bg: "#F3E8FF",
      color: "#7C3AED",
      badge: "All Plans",
      to: "/itineraries",
    },
    {
      label: "Published",
      value: data?.published_itineraries ?? 0,
      icon: "bi-check-circle-fill",
      bg: "#DCFCE7",
      color: "#16A34A",
      badge: "Live",
      to: "/itineraries?tab=shared-links",
    },
    {
      label: "Customers",
      value: data?.total_customers ?? 0,
      icon: "bi-people-fill",
      bg: "#DBEAFE",
      color: "#2563EB",
      badge: "Active",
      to: "/customers",
    },
    {
      label: "Link Views",
      value: data?.total_link_views ?? 0,
      icon: "bi-eye-fill",
      bg: "#FCE7F3",
      color: "#EC4899",
      badge: `${data?.draft_itineraries ?? 0} Drafts`,
      to: "/itineraries?tab=itineraries",
    },
  ];

  const allMonthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const nowMonth = new Date().getMonth();
  const reportMap = new Map(
    (data?.monthly_reports || []).map((m) => [m.month.slice(0, 3).toLowerCase(), m.total || 0])
  );
  const months = Array.from({ length: 8 }, (_, idx) => {
    const mIdx = (nowMonth - 7 + idx + 12) % 12;
    const label = allMonthNames[mIdx];
    return { month: label, total: reportMap.get(label.toLowerCase()) || 0 };
  });
  const maxTotal = Math.max(1, ...months.map((m) => m.total));

  return (
    <div className="d-flex flex-column gap-4">
      {/* Top Unified 4-Column KPI Strip */}
      <div className="saas-card p-3 p-md-4">
        <div className="row g-3 g-md-0">
          {kpis.map((k, idx) => (
            <div
              key={k.label}
              className={`col-6 col-lg-3 px-md-4 ${idx < 3 ? "border-end-md" : ""}`}
              style={{ cursor: "pointer" }}
              onClick={() => navigate(k.to)}
            >
              <div className="d-flex align-items-center gap-2 mb-2">
                <span
                  className="d-inline-flex align-items-center justify-content-center rounded-circle"
                  style={{ width: 32, height: 32, backgroundColor: k.bg, color: k.color }}
                >
                  <i className={`bi ${k.icon} small`} />
                </span>
                <span className="small fw-medium text-muted">{k.label}</span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-dark">{k.value}</span>
                <span
                  className="badge rounded-pill fw-semibold"
                  style={{ backgroundColor: k.bg, color: k.color, fontSize: "0.7rem" }}
                >
                  {k.badge}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Middle Row: Monthly Chart + Gradient Quick Action Card */}
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="saas-card p-4 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <div className="small text-muted fw-medium">Monthly Itineraries</div>
                <div className="fs-4 fw-bold text-dark">
                  {data?.total_itineraries ?? 0} Total Plans
                </div>
              </div>
              <button
                className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                onClick={() => navigate("/reports")}
              >
                View Reports
              </button>
            </div>

            {months.length === 0 ? (
              <div className="text-center text-muted py-5 small">No monthly data yet.</div>
            ) : (
              <div className="pt-3">
                {(() => {
                  const W = 680;
                  const H = 170;
                  const padX = 28;
                  const padTop = 24;
                  const padBottom = 14;
                  const plotW = W - padX * 2;
                  const plotH = H - padTop - padBottom;
                  const n = months.length;
                  const pts = months.map((m, i) => {
                    const x = n === 1 ? W / 2 : padX + (i / (n - 1)) * plotW;
                    const y = padTop + plotH - ((m.total || 0) / maxTotal) * plotH;
                    return { x, y, ...m };
                  });
                  const linePath = pts.reduce((acc, p, i) => {
                    if (i === 0) return `M ${p.x} ${p.y}`;
                    const prev = pts[i - 1];
                    const cx = (prev.x + p.x) / 2;
                    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
                  }, "");
                  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padTop + plotH} L ${pts[0].x} ${padTop + plotH} Z`;
                  return (
                    <>
                      <svg viewBox={`0 0 ${W} ${H}`} className="w-100" style={{ height: 180, overflow: "visible" }}>
                        <defs>
                          <linearGradient id="dashLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#7C3AED" />
                            <stop offset="100%" stopColor="#EC4899" />
                          </linearGradient>
                          <linearGradient id="dashAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>
                        {[0, 0.33, 0.66, 1].map((r, idx) => {
                          const gy = padTop + r * plotH;
                          return <line key={idx} x1={padX} y1={gy} x2={W - padX} y2={gy} stroke="#E2E8F0" strokeDasharray="4 4" strokeWidth="1" />;
                        })}
                        <path d={areaPath} fill="url(#dashAreaGrad)" />
                        <path d={linePath} fill="none" stroke="url(#dashLineGrad)" strokeWidth="3" strokeLinecap="round" />
                        {pts.map((p, i) => {
                          const isPeak = p.total === maxTotal && p.total > 0;
                          return (
                            <g key={i}>
                              {isPeak && (
                                <g transform={`translate(${p.x}, ${p.y - 20})`}>
                                  <rect x="-26" y="-11" width="52" height="20" rx="10" fill="#0F172A" />
                                  <text x="0" y="3" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="600">
                                    {p.total} {p.total === 1 ? "plan" : "plans"}
                                  </text>
                                </g>
                              )}
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={isPeak ? 6 : 4}
                                fill={isPeak ? "#EC4899" : p.total > 0 ? "#7C3AED" : "#CBD5E1"}
                                stroke="#FFFFFF"
                                strokeWidth="2"
                              >
                                <title>{`${p.month}: ${p.total} ${p.total === 1 ? "plan" : "plans"}`}</title>
                              </circle>
                            </g>
                          );
                        })}
                      </svg>
                      <div className="d-flex justify-content-between px-2 mt-1">
                        {months.map((m, i) => (
                          <span
                            key={i}
                            className={m.total === maxTotal && m.total > 0 ? "fw-bold text-dark" : "text-muted"}
                            style={{ fontSize: "0.75rem" }}
                          >
                            {m.month.slice(0, 3)}
                          </span>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div
            className="rounded-4 p-4 h-100 d-flex flex-column justify-content-between text-white shadow-sm"
            style={{
              background: "linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)",
            }}
          >
            <div>
              <span className="badge bg-white text-dark rounded-pill px-3 py-1 mb-3 fw-semibold">
                NEO ASPIRE
              </span>
              <h5 className="fw-bold mb-2 text-white">
                Welcome back, {user?.full_name || user?.username || "Team"}!
              </h5>
              <p className="small mb-0" style={{ opacity: 0.9 }}>
                Create customized travel itineraries, export executive PDFs, and share live
                customer websites in seconds.
              </p>
            </div>
            <button
              className="btn bg-white text-dark fw-bold rounded-pill py-2 mt-4 w-100 shadow-sm"
              onClick={() => navigate("/itineraries/new")}
            >
              + New Itinerary
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Activities + Recent Itineraries Table */}
      <div className="row g-4">
        <div className="col-lg-4">
          <div className="saas-card p-4 h-100">
            <h6 className="fw-bold text-dark mb-3">Activities</h6>
            <div className="d-flex flex-column gap-3">
              {(data?.recent_itineraries || []).slice(0, 4).map((it) => (
                <div
                  key={it.id}
                  className="d-flex align-items-start gap-3"
                  style={{ cursor: "pointer" }}
                  onClick={() => navigate(`/itineraries/${it.id}/edit`)}
                >
                  <span
                    className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 fw-bold small"
                    style={{
                      width: 34,
                      height: 34,
                      backgroundColor: "#F3E8FF",
                      color: "#7C3AED",
                    }}
                  >
                    {(it.customer_name || "C").charAt(0).toUpperCase()}
                  </span>
                  <div className="small">
                    <div className="fw-semibold text-dark">{it.title}</div>
                    <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                      {it.customer_name} &bull; {it.itinerary_code}
                    </div>
                  </div>
                </div>
              ))}
              {(!data?.recent_itineraries || data.recent_itineraries.length === 0) && (
                <div className="text-muted small">No recent activity.</div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="saas-card p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-dark mb-0">Recent Itineraries</h6>
              <button
                className="btn btn-sm btn-link text-decoration-none fw-semibold"
                style={{ color: "#7C3AED" }}
                onClick={() => navigate("/itineraries")}
              >
                View All &rarr;
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Trip Title</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.recent_itineraries || []).slice(0, 5).map((it) => (
                    <tr
                      key={it.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => navigate(`/itineraries/${it.id}/edit`)}
                    >
                      <td className="fw-semibold text-dark">{it.itinerary_code}</td>
                      <td>{it.title}</td>
                      <td className="text-muted">{it.customer_name}</td>
                      <td className="fw-semibold">{formatINR(it.final_total || 0)}</td>
                      <td>
                        <span
                          className="badge rounded-pill px-2 py-1"
                          style={{
                            backgroundColor: it.status === "PUBLISHED" ? "#DCFCE7" : "#FEF3C7",
                            color: it.status === "PUBLISHED" ? "#16A34A" : "#D97706",
                            fontSize: "0.7rem",
                          }}
                        >
                          {it.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!data?.recent_itineraries || data.recent_itineraries.length === 0) && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        No itineraries yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
