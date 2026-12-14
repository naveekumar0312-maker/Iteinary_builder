import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, downloadBlob } from "../../services/api";
import type { PublicItinerarySnapshot } from "../../types";
import { CustomerItineraryView } from "./CustomerItineraryView";

export const PublicItineraryPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicItinerarySnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    api
      .get(`/sharing/public/${token}/`)
      .then((res) => setData(res.data))
      .catch((err) => {
        setErrorMsg(
          err.response?.data?.detail || "This travel itinerary link is unavailable or has expired."
        );
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleDownloadPDF = async (pages: "auto" | "1" | "2" | "3" = "auto") => {
    if (!token) return;
    setDownloadingPdf(true);
    try {
      const res = await api.get(`/pdf/public/${token}/`, {
        params: { pages },
        responseType: "blob",
      });
      const suffix = pages === "auto" ? "" : `_${pages}page`;
      downloadBlob(res.data, `${data?.itinerary_code || "itinerary"}${suffix}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-vh-100 d-flex flex-column justify-content-center align-items-center bg-warm">
        <div className="spinner-border text-navy mb-3" />
        <p className="text-muted small">Loading your travel itinerary...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-vh-100 d-flex justify-content-center align-items-center bg-warm p-3">
        <div className="bg-white border rounded-4 p-5 text-center shadow-sm" style={{ maxWidth: 480 }}>
          <i className="bi bi-link-45deg display-3 text-danger" />
          <h4 className="fw-bold text-navy mt-3">Itinerary Unavailable</h4>
          <p className="text-muted small mb-0">{errorMsg}</p>
        </div>
      </div>
    );
  }

  return (
    <CustomerItineraryView
      data={data}
      onDownloadPDF={handleDownloadPDF}
      downloadingPdf={downloadingPdf}
    />
  );
};
