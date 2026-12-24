import React, { useEffect, useState } from "react";
import { api, downloadBlob, formatINR } from "../../services/api";
import { CustomDatePicker } from "../../components/CustomDatePicker";

export const ReportsPage: React.FC = () => {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await api.get("/reports/summary/", { params });
      setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleExport = async () => {
    const params: any = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    const res = await api.get("/reports/export/", { params, responseType: "blob" });
    downloadBlob(res.data, "itineraries_report.xlsx");
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold text-navy mb-0">Reports &amp; Analytics</h4>
          <p className="text-muted small mb-0">Employee performance, destination demand, monthly trends &amp; link views</p>
        </div>
        <button className="btn btn-teal btn-sm" onClick={handleExport}>
          <i className="bi bi-file-earmark-excel me-1" /> Export to Excel
        </button>
      </div>

      <div className="saas-card p-3 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <label className="form-label small fw-medium mb-1">Start Date</label>
            <CustomDatePicker value={startDate} onChange={(val) => setStartDate(val)} />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-medium mb-1">End Date</label>
            <CustomDatePicker value={endDate} min={startDate || undefined} onChange={(val) => setEndDate(val)} />
          </div>
          <div className="col-md-3">
            <button className="btn btn-navy btn-sm" onClick={fetchReports}>Apply Filter</button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-navy" /></div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="saas-card p-3 h-100">
              <h6 className="fw-bold text-navy mb-3">Employee-wise Itineraries</h6>
              <div className="table-responsive">
                <table className="table table-sm small mb-0">
                  <thead className="table-light">
                    <tr><th>Employee</th><th>Total</th><th>Published</th><th>Draft</th><th>Value</th></tr>
                  </thead>
                  <tbody>
                    {(data?.by_employee || []).map((e: any, idx: number) => (
                      <tr key={idx}>
                        <td className="fw-medium">{e.employee_name}</td>
                        <td>{e.total}</td>
                        <td className="text-success">{e.published}</td>
                        <td className="text-warning">{e.draft}</td>
                        <td>{formatINR(e.total_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="saas-card p-3 h-100">
              <h6 className="fw-bold text-navy mb-3">Destination-wise Demand</h6>
              <div className="table-responsive">
                <table className="table table-sm small mb-0">
                  <thead className="table-light">
                    <tr><th>Destination</th><th>Total</th><th>Published</th><th>Total Value</th></tr>
                  </thead>
                  <tbody>
                    {(data?.by_destination || []).map((d: any, idx: number) => (
                      <tr key={idx}>
                        <td className="fw-medium">{d.destination_name}</td>
                        <td>{d.total}</td>
                        <td className="text-success">{d.published}</td>
                        <td>{formatINR(d.total_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="col-lg-12">
            <div className="saas-card p-3">
              <h6 className="fw-bold text-navy mb-3">Customer Link Engagement</h6>
              <div className="table-responsive">
                <table className="table table-sm small mb-0" style={{ minWidth: 680 }}>
                  <thead className="table-light">
                    <tr>
                      <th className="text-nowrap">Itinerary</th>
                      <th className="text-nowrap">Customer</th>
                      <th className="text-nowrap">Destination</th>
                      <th className="text-nowrap">Total Views</th>
                      <th className="text-nowrap">Unique Views</th>
                      <th className="text-nowrap">Last Viewed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.link_views || []).map((lv: any, idx: number) => (
                      <tr key={idx}>
                        <td className="fw-semibold">{lv.itinerary_code}</td>
                        <td>{lv.customer_name}</td>
                        <td>{lv.destination_name}</td>
                        <td>{lv.total_views}</td>
                        <td>{lv.unique_views}</td>
                        <td>
                          {lv.last_viewed_at ? (
                            <div>
                              <div className="fw-medium text-dark" style={{ fontSize: "0.85rem" }}>
                                {new Date(lv.last_viewed_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                              </div>
                              <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                                {new Date(lv.last_viewed_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
