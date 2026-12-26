import React from "react";
import { formatINR } from "../../services/api";
import type { PublicItinerarySnapshot } from "../../types";

interface Props {
  data: PublicItinerarySnapshot;
  onDownloadPDF?: (pages: "auto" | "1" | "2" | "3") => void;
  downloadingPdf?: boolean;
  isPreview?: boolean;
}

const TEMPLATE_THEMES: Record<string, { primary: string; accent: string; highlight: string; bg: string }> = {
  "editorial-navy": { primary: "#0F2342", accent: "#0D9488", highlight: "#C9A24D", bg: "#F8FAFC" },
  "coastal-teal": { primary: "#0B4F6C", accent: "#0D9488", highlight: "#D4A373", bg: "#F4FAFC" },
  "emerald-forest": { primary: "#133A2A", accent: "#15803D", highlight: "#D97706", bg: "#F6FAF7" },
  "royal-heritage": { primary: "#2D1B33", accent: "#9333EA", highlight: "#C59B27", bg: "#FDFBF7" },
  "modern-slate": { primary: "#1E293B", accent: "#2563EB", highlight: "#F59E0B", bg: "#F8FAFC" },
};

export const CustomerItineraryView: React.FC<Props> = ({
  data,
  onDownloadPDF,
  downloadingPdf,
}) => {
  const [pdfPages, setPdfPages] = React.useState<"auto" | "1" | "2" | "3">("auto");
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { company, trip, days, hotels, vehicles, tariff } = data;

  React.useEffect(() => {
    const duration =
      trip.number_of_nights === 0
        ? "One-Day Tour"
        : `${trip.number_of_nights} Nights / ${trip.number_of_days} Days`;
    document.title = `${trip.customer_name || "Customer"} Itinerary | ${duration}`;
    return () => {
      document.title = "Neo Aspire — Travel Itinerary Builder";
    };
  }, [trip.customer_name, trip.number_of_nights, trip.number_of_days]);
  const theme = TEMPLATE_THEMES[data.template_slug] || TEMPLATE_THEMES["editorial-navy"];
  const hasTerms =
    data.payment_terms?.length > 0 ||
    (data.show_bank_details && data.bank_details) ||
    data.cancellation_notes?.length > 0 ||
    data.cancellation_rules?.length > 0 ||
    data.general_terms?.length > 0;

  const whatsappUrl = company.mobile
    ? `https://wa.me/91${company.mobile.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(
        `Hi, I have a query about ${trip.title} (${data.itinerary_code})`
      )}`
    : "";

  return (
    <div
      className="min-vh-100 customer-itinerary-page"
      style={
        {
          backgroundColor: theme.bg,
          "--navy-primary": theme.primary,
          "--teal-accent": theme.accent,
          "--gold-accent": theme.highlight,
        } as React.CSSProperties
      }
    >
      <style>{`
        @keyframes ciFadeInUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .customer-itinerary-root {
          font-size: 15px !important;
          line-height: 1.65;
          color: #4B5563;
        }
        .customer-itinerary-root h3 {
          font-size: 1.65rem !important;
          letter-spacing: -0.02em;
        }
        .customer-itinerary-root h5 {
          font-size: 1.05rem !important;
        }
        .customer-itinerary-root .small,
        .customer-itinerary-root li {
          font-size: 0.92rem !important;
        }
        .customer-itinerary-root .card,
        .customer-itinerary-root .saas-card,
        .customer-itinerary-root .bg-white.border.rounded-3 {
          background: #FFFFFF;
          border: 1px solid #EAECEF !important;
          border-radius: 14px !important;
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04) !important;
          padding: 20px 24px !important;
          animation: ciFadeInUp 0.45s ease-out both;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .customer-itinerary-root h1,
        .customer-itinerary-root h2,
        .customer-itinerary-root h3,
        .customer-itinerary-root h4,
        .customer-itinerary-root h5,
        .customer-itinerary-root h6,
        .customer-itinerary-root .text-navy,
        .customer-itinerary-root .fw-bold {
          color: #000000 !important;
          font-weight: 700 !important;
        }
        .customer-itinerary-root .bi-check-circle,
        .customer-itinerary-root .bi-check-circle-fill,
        .customer-itinerary-root .bi-check2,
        .customer-itinerary-root .bi-check2-circle {
          color: #7C3AED !important;
        }
        .customer-itinerary-root .text-white,
        .customer-itinerary-root .text-white * {
          color: #FFFFFF !important;
        }
        .customer-itinerary-root .card,
        .customer-itinerary-root .saas-card {
          background: #FFFFFF;
          border: 1px solid #EAECEF !important;
          border-radius: 14px !important;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04) !important;
          animation: ciFadeInUp 0.45s ease-out both;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .customer-itinerary-root .card:hover,
        .customer-itinerary-root .saas-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 22px rgba(17, 24, 39, 0.08) !important;
        }
      `}</style>
      {/* Clean Sticky Header */}
      <header
        className="border-bottom sticky-top bg-white"
        style={{ zIndex: 1010 }}
      >
        <div className="container py-2 py-md-3 d-flex justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <img
              src={company.logo || "/aspire-logo.png"}
              alt={company.company_name}
              style={{ maxHeight: 46, maxWidth: 165, objectFit: "contain" }}
            />
          </div>

          <div className="d-flex align-items-center gap-2">
            {company.mobile && (
              <a
                href={`tel:${company.mobile}`}
                className="btn btn-sm rounded-3 px-3 py-2 d-none d-md-inline-flex align-items-center gap-2 fw-semibold text-white"
                style={{ backgroundColor: "#EC4899", borderColor: "#EC4899" }}
              >
                <i className="bi bi-headset" /> Hotline
              </a>
            )}

            <button
              type="button"
              className="btn btn-light btn-sm d-md-none border"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation"
            >
              <i className={`bi ${mobileMenuOpen ? "bi-x-lg" : "bi-list"} fs-5 text-navy`} />
            </button>
          </div>
        </div>



        {mobileMenuOpen && (
          <div className="d-md-none border-top bg-white px-3 py-3">
            <div className="d-flex flex-column gap-2 small fw-medium mb-3">
              <a href="#overview" onClick={() => setMobileMenuOpen(false)} className="text-decoration-none text-navy py-1 border-bottom">1. Trip Overview</a>
              {days?.length > 0 && <a href="#itinerary" onClick={() => setMobileMenuOpen(false)} className="text-decoration-none text-navy py-1 border-bottom">2. Day-wise Plan</a>}
              <a href="#transport-tariff" onClick={() => setMobileMenuOpen(false)} className="text-decoration-none text-navy py-1 border-bottom">3. Transport &amp; Tariff</a>
              {(data.inclusions?.length > 0 || data.exclusions?.length > 0 || data.important_notes?.length > 0) && (
                <a href="#inclusions-notes" onClick={() => setMobileMenuOpen(false)} className="text-decoration-none text-navy py-1 border-bottom">4. Inclusions &amp; Notes</a>
              )}
              {hasTerms && <a href="#terms" onClick={() => setMobileMenuOpen(false)} className="text-decoration-none text-navy py-1 border-bottom">5. Terms &amp; Bank</a>}
            </div>
            {onDownloadPDF && (
              <div className="d-flex gap-2">
                <select
                  className="form-select form-select-sm"
                  value={pdfPages}
                  onChange={(e) => setPdfPages(e.target.value as any)}
                >
                  <option value="auto">Auto PDF</option>
                  <option value="1">1-Page PDF</option>
                  <option value="2">2-Page PDF</option>
                  <option value="3">3-Page PDF</option>
                </select>
                <button
                  className="btn btn-navy btn-sm text-nowrap"
                  onClick={() => { setMobileMenuOpen(false); onDownloadPDF(pdfPages); }}
                  disabled={downloadingPdf}
                >
                  <i className="bi bi-file-earmark-arrow-down me-1" />
                  {downloadingPdf ? "Preparing..." : "Download PDF"}
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="container py-4">
        {/* Horizontal Gradient Summary Banner */}
        <section
          id="overview"
          className="p-4 text-white mb-4 shadow-sm"
          style={{
            borderRadius: "8px",
            background: "linear-gradient(90deg, #7C3AED 0%, #EC4899 55%, #38BDF8 100%)",
          }}
        >
          <div className="row g-3 align-items-center">
            <div className="col-lg-4">
              <h2 className="fw-bold mb-1 text-white" style={{ fontSize: "1.6rem" }}>{trip.title}</h2>
              <div className="text-white-50" style={{ fontSize: "0.95rem" }}>
                {trip.number_of_nights === 0
                  ? "One-Day Tour (Same-Day Return)"
                  : `${trip.number_of_nights} Nights / ${trip.number_of_days} Days`}{" "}
                &bull; {trip.destination_name}
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="text-white-50" style={{ fontSize: "0.8rem" }}>
                <i className="bi bi-calendar3 me-1" /> Travel Date
              </div>
              <div className="fw-semibold" style={{ fontSize: "1rem" }}>
                {trip.start_date ? `${trip.start_date}${trip.end_date ? ` – ${trip.end_date}` : ""}` : "Flexible"}
              </div>
            </div>
            <div className="col-6 col-lg-2">
              <div className="text-white-50" style={{ fontSize: "0.8rem" }}>
                <i className="bi bi-people me-1" /> Total Travelers
              </div>
              <div className="fw-semibold" style={{ fontSize: "1rem" }}>
                {trip.travel_type === "School/College Tour"
                  ? `${trip.adults} Students${trip.children > 0 ? ` + ${trip.children} Teachers` : ""}`
                  : trip.travel_type === "Corporate Tour"
                  ? `${trip.adults} Employees`
                  : trip.travel_type === "Honeymoon Tour"
                  ? `${trip.adults} Adults (Couple)`
                  : trip.travel_type === "Group Tour"
                  ? `${trip.adults} Members${trip.children > 0 ? `, ${trip.children} Child` : ""}`
                  : trip.travel_type === "Adventure Trip"
                  ? `${trip.adults} Participants${trip.children > 0 ? `, ${trip.children} Child` : ""}`
                  : `${trip.adults} Adults${trip.children > 0 ? `, ${trip.children} Child` : ""}`}
              </div>
            </div>
            <div className="col-lg-3 text-lg-end">
              {trip.followup_person && (
                <div className="d-inline-flex align-items-center gap-2 text-start">
                  <div
                    className="rounded-circle bg-white text-navy fw-bold d-flex align-items-center justify-content-center"
                    style={{ width: 34, height: 34, fontSize: "0.85rem" }}
                  >
                    {trip.followup_person.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-white-50" style={{ fontSize: "0.7rem" }}>Curated by</div>
                    <div className="fw-semibold small">{trip.followup_person}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Main 2-Column Layout: Left Timeline + Right Sticky Trip Summary */}
        <div className="row g-4">
          {/* LEFT COLUMN */}
          <div className="col-lg-8">
            <h3 className="fw-bold text-navy text-center mb-2" style={{ fontSize: "1.6rem" }}>
              Hi {trip.customer_name} 👋 , Here&apos;s your Day wise itinerary
            </h3>
            <div className="d-flex justify-content-center mb-4">
              <svg width="160" height="22" viewBox="0 0 160 22" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 6C48 18 106 18 152 7" stroke="#EC4899" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M143 3L153 6.8L147 15" stroke="#EC4899" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            {/* 2. Day-wise Vertical Timeline */}
            {days?.length > 0 && (
              <section id="itinerary" className="mb-5">
                <div className="ps-3 ps-md-4" style={{ borderLeft: "2px solid #e2e8f0" }}>
                  {days.map((day) => (
                    <div key={day.day_number} className="position-relative mb-4">
                      <span
                        className="position-absolute rounded-circle"
                        style={{
                          width: 12,
                          height: 12,
                          backgroundColor: "#EC4899",
                          left: "-23px",
                          top: "6px",
                        }}
                      />
                      <h5 className="fw-bold text-navy mb-3 fs-6">
                        Day {day.day_number}
                        {day.date ? ` – ${day.date}` : ""}
                        {day.title ? ` – ${day.title}` : ""}
                      </h5>

                      <div className="d-flex flex-column gap-2">
                        {/* Meals Card */}
                        {(day.breakfast_details || day.lunch_details || day.dinner_details) && (
                          <div className="bg-white border rounded-3 p-3 p-md-4" style={{ boxShadow: "0 2px 12px rgba(15, 23, 42, 0.06)" }}>
                            <div className="fw-semibold mb-1" style={{ color: "#7C3AED", fontSize: "0.95rem" }}>
                              <i className="bi bi-cup-hot me-2" />Meals
                            </div>
                            <div className="fw-medium text-navy" style={{ fontSize: "1.02rem" }}>
                              {[day.breakfast_details, day.lunch_details, day.dinner_details]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          </div>
                        )}

                        {/* Transfer / Pickup Card */}
                        {(day.pickup_details || day.transfer_details) && (
                          <div className="bg-white border rounded-3 p-3 p-md-4" style={{ boxShadow: "0 2px 12px rgba(15, 23, 42, 0.06)" }}>
                            <div className="small fw-semibold mb-1" style={{ color: "#7C3AED" }}>
                              <i className="bi bi-car-front me-2" />Transfer
                            </div>
                            <div className="fw-bold text-navy" style={{ fontSize: "1rem" }}>
                              {day.pickup_details && `Pickup: ${day.pickup_details}`}
                              {day.pickup_details && day.transfer_details ? " | " : ""}
                              {day.transfer_details}
                            </div>
                          </div>
                        )}

                        {/* Sightseeing Cards */}
                        {day.places?.map((p, idx) => (
                          <div key={idx} className="bg-white border rounded-3 p-3 p-md-4" style={{ boxShadow: "0 2px 12px rgba(15, 23, 42, 0.06)" }}>
                            <div className="d-flex justify-content-between align-items-center mb-1">
                              <div className="small fw-semibold" style={{ color: "#7C3AED" }}>
                                <i className="bi bi-geo-alt me-2" />Sightseeing
                              </div>
                              <div className="d-flex gap-1">
                                {p.notes && (
                                  <span className="badge bg-light text-navy border">{p.notes}</span>
                                )}
                                {p.duration && (
                                  <span className="badge bg-light text-muted border">{p.duration}</span>
                                )}
                              </div>
                            </div>
                            <div className="fw-bold text-navy" style={{ fontSize: "1.05rem" }}>{p.name}</div>
                            {p.description && (
                              <div className="text-muted mt-1" style={{ fontSize: "0.98rem", lineHeight: 1.65 }}>{p.description}</div>
                            )}
                          </div>
                        ))}

                        {/* Day Schedule / Bullet Points */}
                        {((day.activities_summary && day.activities_summary.trim()) || (day.places && day.places.length > 0)) && (
                          <div className="bg-white border rounded-3 p-3 p-md-4" style={{ boxShadow: "0 2px 12px rgba(15, 23, 42, 0.06)" }}>
                            <div className="small fw-semibold mb-2" style={{ color: "#7C3AED" }}>
                              <i className="bi bi-list-check me-2" />Day Schedule
                            </div>
                            <ul className="mb-0 ps-3" style={{ color: "#1E293B", fontSize: "1rem", lineHeight: 1.75 }}>
                              {(day.activities_summary || "")
                                .split("\n")
                                .map((line) => line.trim())
                                .filter(Boolean)
                                .map((line, lIdx) => {
                                  const pipeIdx = line.indexOf("|");
                                  if (pipeIdx !== -1) {
                                    const timePart = line.slice(0, pipeIdx).trim();
                                    const textPart = line.slice(pipeIdx + 1).trim();
                                    return (
                                      <li key={lIdx} className="mb-1 d-flex align-items-baseline gap-3" style={{ listStyle: "none", marginLeft: "-1rem" }}>
                                        <span className="fw-semibold text-navy" style={{ minWidth: "78px", flexShrink: 0 }}>{timePart}</span>
                                        <span>{textPart}</span>
                                      </li>
                                    );
                                  }
                                  return <li key={lIdx} className="mb-1">{line}</li>;
                                })}
                              {day.places && day.places.length > 0 && (
                                <li className="mb-1">
                                  <strong>Places to Visit:</strong>
                                  <ul className="list-unstyled ps-3 mt-1 mb-0">
                                    {day.places.map((p, pIdx) => (
                                      <li key={pIdx} className="mb-1">&#10146; {p.name}</li>
                                    ))}
                                  </ul>
                                </li>
                              )}
                            </ul>
                          </div>
                        )}

                        {/* Unified 3-Box Info Strip: Stay | Meals | Transport */}
                        {((day.hotel_checkin && day.hotel_checkin.toLowerCase() !== "check in hotel") ||
                          (day.night_stay && day.night_stay !== "Night Stay in Hotel") ||
                          day.breakfast_details ||
                          day.lunch_details ||
                          day.dinner_details) && (
                          <div className="row g-2 mt-2 pt-2 border-top">
                            <div className="col-md-4">
                              <div className="p-2 rounded border bg-light h-100">
                                <div className="text-uppercase fw-bold text-muted" style={{ fontSize: "0.7rem" }}>Stay</div>
                                <div className="fw-semibold text-navy small">
                                  {(day.night_stay && day.night_stay !== "Night Stay in Hotel")
                                    ? day.night_stay
                                    : (day.hotel_checkin && day.hotel_checkin.toLowerCase() !== "check in hotel")
                                    ? day.hotel_checkin
                                    : "As per plan"}
                                </div>
                              </div>
                            </div>
                            <div className="col-md-4">
                              <div className="p-2 rounded border bg-light h-100">
                                <div className="text-uppercase fw-bold text-muted" style={{ fontSize: "0.7rem" }}>Meals</div>
                                <div className="fw-semibold text-navy small">
                                  {[day.breakfast_details, day.lunch_details, day.dinner_details].filter(Boolean).join(", ") || "As per hotel plan"}
                                </div>
                              </div>
                            </div>
                            <div className="col-md-4">
                              <div className="p-2 rounded border bg-light h-100">
                                <div className="text-uppercase fw-bold text-muted" style={{ fontSize: "0.7rem" }}>Transport</div>
                                <div className="fw-semibold text-navy small">
                                  {data.vehicles?.[0]?.vehicle_name || "Private Vehicle"}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}



            {/* 3. Transportation & Tariff */}
            <section id="transport-tariff" className="mb-4">
              {vehicles?.length > 0 && (
                <div className="bg-white border rounded-3 p-4 shadow-sm mb-4">
                  <h5 className="fw-bold text-navy mb-3">Transportation</h5>
                  <div className="row g-3">
                    {vehicles.map((v, idx) => (
                      <div key={idx} className="col-md-6">
                        <div className="border rounded-3 p-3 h-100 bg-light">
                          <div className="fw-bold text-navy small">
                            {v.vehicle_type}{v.vehicle_name ? ` — ${v.vehicle_name}` : ""}
                          </div>
                          {(v.pickup_location || v.drop_location) && (
                            <div className="small text-muted mt-1">
                              {v.pickup_location} &rarr; {v.drop_location}
                            </div>
                          )}
                          {(v.dep_time || v.arr_time) && (
                            <div className="small text-muted mt-1">
                              {v.dep_time ? `Dep: ${v.dep_time}` : ""}{v.dep_time && v.arr_time ? " • " : ""}{v.arr_time ? `Arr: ${v.arr_time}` : ""}
                            </div>
                          )}
                          {Array.isArray(v.schedule_legs) && v.schedule_legs.length > 0 && (
                            <div className="small text-muted mt-1">
                              {v.schedule_legs.map((leg: any, lIdx: number) => (
                                <div key={lIdx}>
                                  <strong>{leg.direction || "Journey"}:</strong> {leg.trip}{leg.name ? ` • ${leg.name}` : ""}{leg.number ? ` (${leg.number})` : ""}
                                </div>
                              ))}
                            </div>
                          )}
                          {v.transportation_details && (
                            <div className="small text-muted mt-1">{v.transportation_details}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white border rounded-3 overflow-hidden shadow-sm">
                <div className="p-3 px-4 border-bottom bg-light">
                  <h5 className="fw-bold text-navy mb-0">Tariff Chart</h5>
                </div>
                <table className="table mb-0 small align-middle">
                  <tbody>
                    <tr><td className="px-4 fw-medium" style={{ width: "42%" }}>No. of Passengers</td><td className="px-4">{tariff.passengers_summary}</td></tr>
                    {tariff.accommodation_label && !(trip.number_of_nights === 0 && (!hotels || hotels.length === 0)) && (
                      <tr><td className="px-4 fw-medium">Type of Accommodation</td><td className="px-4">{tariff.accommodation_label}</td></tr>
                    )}
                    {tariff.transportation_label && (
                      <tr><td className="px-4 fw-medium">Mode of Transport (Incl.)</td><td className="px-4">{tariff.transportation_label}</td></tr>
                    )}
                    {tariff.food_label && (
                      <tr><td className="px-4 fw-medium">Food</td><td className="px-4">{tariff.food_label}</td></tr>
                    )}
                    <tr><td className="px-4 fw-medium">Additional Activities (Incl.)</td><td className="px-4">{tariff.additional_activities_label || "Nil"}</td></tr>
                    <tr><td className="px-4 fw-medium">Additional Services (Incl.)</td><td className="px-4">{tariff.override_reason || "Nil"}</td></tr>
                    <tr style={{ backgroundColor: "#FEF3C7" }}>
                      <td className="px-4 py-3 fw-bold text-navy">Total Package Cost</td>
                      <td className="px-4 py-3 fw-bold text-navy fs-6">
                        {formatINR(tariff.final_total)}/- ({tariff.passengers_summary})
                        {Number(tariff.per_person_cost || 0) > 0 && ` • ${formatINR(tariff.per_person_cost)}/- Per Person`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* 4. Inclusions, Exclusions & Notes */}
            <section id="inclusions-notes" className="mb-4">
              <div className="row g-3 mb-3">
                {data.inclusions?.length > 0 && (
                  <div className="col-md-6">
                    <div className="bg-white border rounded-3 p-4 h-100 shadow-sm">
                      <h6 className="fw-bold text-navy mb-3" style={{ fontSize: "1.12rem" }}>
                        <i className="bi bi-check-circle-fill text-success me-2" />Package Inclusions
                      </h6>
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0" style={{ fontSize: "1rem", lineHeight: 1.75, color: "#334155" }}>
                        {data.inclusions.map((inc, i) => (
                          <li key={i} className="d-flex gap-2">
                            <i className="bi bi-check2 text-success fw-bold" /><span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
                {data.exclusions?.length > 0 && (
                  <div className="col-md-6">
                    <div className="bg-white border rounded-3 p-4 h-100 shadow-sm">
                      <h6 className="fw-bold text-navy mb-3" style={{ fontSize: "1.12rem" }}>
                        <i className="bi bi-x-circle-fill text-danger me-2" />Package Exclusions
                      </h6>
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0" style={{ fontSize: "1rem", lineHeight: 1.75, color: "#334155" }}>
                        {data.exclusions.map((exc, i) => (
                          <li key={i} className="d-flex gap-2">
                            <i className="bi bi-dash text-danger fw-bold" /><span>{exc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {data.important_notes?.length > 0 && (
                <div className="bg-white border rounded-3 p-4 shadow-sm">
                  <h6 className="fw-bold text-navy mb-2" style={{ fontSize: "1.12rem" }}>Important Information</h6>
                  <ul className="mb-0 ps-3 d-flex flex-column gap-1" style={{ fontSize: "1rem", lineHeight: 1.75, color: "#334155" }}>
                    {data.important_notes.map((n, i) => <li key={i}>{n}</li>)}
                  </ul>
                </div>
              )}
            </section>

            {/* 5. Terms, Bank & Cancellation */}
            {hasTerms && (
              <section id="terms" className="mb-4">
                <div className="bg-white border rounded-3 p-4 shadow-sm d-flex flex-column gap-4">
                  {data.payment_terms?.length > 0 && (
                    <div className="pb-3 border-bottom">
                      <h6 className="fw-bold text-navy mb-2" style={{ fontSize: "1.12rem" }}>Tour Payment by Guest</h6>
                      <ul className="mb-2 ps-3" style={{ fontSize: "1rem", lineHeight: 1.75, color: "#334155" }}>
                        {data.payment_terms.map((pt, i) => <li key={i}>{pt}</li>)}
                      </ul>
                      {data.show_bank_details && data.payment_methods_text && (
                        <p className="small text-navy fw-medium mb-0">{data.payment_methods_text}</p>
                      )}
                    </div>
                  )}

                  <div className="row g-3">
                    {data.show_bank_details && (data.bank_details?.account_no || data.bank_details?.bank_name) && (
                      <div className="col-lg-6">
                        <h6 className="fw-bold text-navy mb-2">Bank Account Details</h6>
                        <table className="table table-bordered table-sm small mb-0">
                          <tbody>
                            <tr><th className="bg-light">Beneficiary</th><td>{data.bank_details.beneficiary_name}</td></tr>
                            <tr><th className="bg-light">Bank</th><td>{data.bank_details.bank_name}</td></tr>
                            <tr><th className="bg-light">Account No</th><td className="fw-bold">{data.bank_details.account_no}</td></tr>
                            <tr><th className="bg-light">IFSC</th><td>{data.bank_details.ifsc_code}</td></tr>
                            <tr><th className="bg-light">Branch</th><td>{data.bank_details.branch_address}</td></tr>
                          </tbody>
                        </table>
                      </div>
                    )}
                    {(data.cancellation_notes?.length > 0 || data.cancellation_rules?.length > 0) && (
                      <div className={data.show_bank_details && (data.bank_details?.account_no || data.bank_details?.bank_name) ? "col-lg-6" : "col-12"}>
                        <h6 className="fw-bold text-navy mb-2" style={{ fontSize: "1.12rem" }}>Cancellation Policy</h6>
                        {data.cancellation_notes?.length > 0 && (
                          <ul className="mb-2 ps-3" style={{ fontSize: "1rem", lineHeight: 1.75, color: "#334155" }}>
                            {data.cancellation_notes.map((cn, i) => <li key={i}>{cn}</li>)}
                          </ul>
                        )}
                        {data.cancellation_rules?.length > 0 && (
                          <div className="table-responsive rounded-3 border overflow-hidden">
                            <table className="table table-hover mb-0 text-center align-middle" style={{ fontSize: "0.95rem" }}>
                              <thead style={{ backgroundColor: "#F8FAFC" }}>
                                <tr>
                                  <th className="py-2 px-3 text-navy fw-semibold">Prior to Departure</th>
                                  <th className="py-2 px-3 text-navy fw-semibold">Charges</th>
                                </tr>
                              </thead>
                              <tbody>
                                {data.cancellation_rules.map((r, i) => (
                                  <tr key={i}>
                                    <td className="py-2 px-3 text-dark">{r.days_prior}</td>
                                    <td className="py-2 px-3">
                                      <span className="badge rounded-pill px-3 py-1" style={{ backgroundColor: "#FEF2F2", color: "#DC2626", fontSize: "0.85rem", fontWeight: 600 }}>
                                        {r.charge_percentage}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT STICKY SIDEBAR: Trip Summary + Curated By + Why Choose Us */}
          <div className="col-lg-4">
            <div className="bg-white border rounded-4 p-4 shadow-sm position-sticky" style={{ top: 112 }}>
              <h5 className="fw-bold text-navy mb-0">Trip Summary</h5>
              <div className="small text-muted mb-3">{trip.title}</div>

              <div className="border-top border-bottom py-3 mb-3">
                <div className="text-muted" style={{ fontSize: "0.9rem" }}>Total Package Cost <span style={{ fontSize: "0.8rem" }}>(inclusive of taxes)</span></div>
                <div className="fs-2 fw-bold text-navy mt-1">{formatINR(tariff.final_total)}</div>
                <div className="text-muted" style={{ fontSize: "0.95rem" }}>{tariff.passengers_summary}</div>
              </div>

              {onDownloadPDF && (
                <button
                  className="btn w-100 py-2 fw-semibold text-white mb-3"
                  style={{ backgroundColor: "#7C3AED", borderColor: "#7C3AED" }}
                  onClick={() => onDownloadPDF(pdfPages)}
                  disabled={downloadingPdf}
                >
                  <i className="bi bi-file-earmark-pdf me-2" />
                  {downloadingPdf ? "Preparing PDF..." : "Download PDF"}
                </button>
              )}

              {trip.followup_person && (
                <div className="rounded-3 p-3 text-center mb-3" style={{ backgroundColor: "#FFF5F2" }}>
                  <div className="text-muted" style={{ fontSize: "0.9rem" }}>Curated by</div>
                  <div className="fw-bold text-navy" style={{ fontSize: "1.1rem" }}>{trip.followup_person}</div>
                  <div className="text-muted mb-1" style={{ fontSize: "0.9rem" }}>{(trip as any).trips_planned || 1}+ trips planned</div>
                  <div className="text-muted mb-2" style={{ fontSize: "0.9rem" }}>For any Queries or Request</div>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm w-100 fw-semibold text-white"
                      style={{ backgroundColor: "#EC4899", borderColor: "#EC4899" }}
                    >
                      <i className="bi bi-whatsapp me-2" />WhatsApp
                    </a>
                  )}
                </div>
              )}

              <div>
                <h6 className="fw-bold text-navy mb-2" style={{ fontSize: "1.05rem" }}>Why Choose us</h6>
                <ul className="list-unstyled text-muted d-flex flex-column gap-2 mb-0" style={{ fontSize: "0.95rem" }}>
                  <li><i className="bi bi-check-circle text-warning me-2" />100% Customized Trip</li>
                  <li><i className="bi bi-check-circle text-warning me-2" />24/7 On-Tour Support</li>
                  <li><i className="bi bi-check-circle text-warning me-2" />Verified Hotels &amp; Drivers</li>
                  <li><i className="bi bi-check-circle text-warning me-2" />Transparent Pricing</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-top py-5 mt-5" style={{ backgroundColor: "#F8FAFC" }}>
        <div className="container text-center">
          <div className="fw-bold text-navy mb-2" style={{ fontSize: "1.1rem" }}>
            {[company.company_name, company.legal_entity_name].filter(Boolean).join(" • ")}
          </div>
          {company.address && (
            <div className="text-muted mb-2" style={{ fontSize: "0.92rem" }}>
              <i className="bi bi-geo-alt me-1 text-primary" />
              {company.address}
            </div>
          )}
          <div className="d-flex flex-wrap justify-content-center gap-3 text-muted" style={{ fontSize: "0.92rem" }}>
            {company.mobile && (
              <span><i className="bi bi-telephone me-1 text-primary" />{company.mobile}</span>
            )}
            {company.email && (
              <span><i className="bi bi-envelope me-1 text-primary" />{company.email}</span>
            )}
            {company.website && (
              <span><i className="bi bi-globe me-1 text-primary" />{company.website}</span>
            )}
          </div>
        </div>
      </footer>
      {/* Floating Scroll to Top Button */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Scroll to top"
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          width: 46,
          height: 46,
          borderRadius: "50%",
          backgroundColor: "#7C3AED",
          color: "#FFFFFF",
          border: "none",
          boxShadow: "0 4px 14px rgba(124, 58, 237, 0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1030,
          cursor: "pointer",
        }}
      >
        <i className="bi bi-arrow-up fs-5" />
      </button>
    </div>
  );
};
