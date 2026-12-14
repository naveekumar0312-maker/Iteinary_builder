import React, { useEffect, useRef, useState } from "react";

interface CustomDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  placeholder?: string;
  className?: string;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
  value,
  onChange,
  min,
  placeholder = "dd-mm-yyyy",
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(value) : new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const fmtDisplay = (iso: string) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return y && m && d ? `${d}-${m}-${y}` : iso;
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={ref} className={`position-relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="form-control form-control-sm d-flex align-items-center justify-content-between w-100 text-start"
        style={{
          borderRadius: 10,
          border: open ? "1.5px solid #7C3AED" : "1px solid #E2E8F0",
          backgroundColor: "#F8FAFC",
          boxShadow: open ? "0 0 0 3px rgba(124, 58, 237, 0.12)" : "none",
          cursor: "pointer",
        }}
      >
        <span className={value ? "text-dark" : "text-muted"}>
          {value ? fmtDisplay(value) : placeholder}
        </span>
        <i className="bi bi-calendar3 text-muted" />
      </button>

      {open && (
        <div
          className="position-absolute start-0 bg-white border shadow-lg mt-1 p-3"
          style={{ zIndex: 1055, borderRadius: 14, width: 270, borderColor: "#EEF2F6" }}
        >
          <div className="d-flex justify-content-between align-items-center mb-2">
            <button type="button" className="btn btn-sm btn-light px-2 py-0" onClick={prevMonth}>
              <i className="bi bi-chevron-left" />
            </button>
            <span className="fw-bold small text-dark">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" className="btn btn-sm btn-light px-2 py-0" onClick={nextMonth}>
              <i className="bi bi-chevron-right" />
            </button>
          </div>

          <div className="d-grid mb-1" style={{ gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
            {DAYS.map((d) => (
              <div key={d} className="text-center text-muted fw-semibold" style={{ fontSize: "0.7rem" }}>
                {d}
              </div>
            ))}
          </div>

          <div className="d-grid" style={{ gridTemplateColumns: "repeat(7, 1fr)", gap: 3 }}>
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const isSelected = value === iso;
              const disabled = Boolean(min && iso < min);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className="btn btn-sm p-1 border-0"
                  style={{
                    borderRadius: 8,
                    fontSize: "0.78rem",
                    backgroundColor: isSelected ? "#7C3AED" : "transparent",
                    color: isSelected ? "#FFFFFF" : disabled ? "#CBD5E1" : "#1E293B",
                    fontWeight: isSelected ? 600 : 400,
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="d-flex justify-content-between mt-2 pt-2 border-top">
            <button
              type="button"
              className="btn btn-sm btn-link text-muted p-0 text-decoration-none"
              style={{ fontSize: "0.75rem" }}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="btn btn-sm btn-link p-0 text-decoration-none fw-semibold"
              style={{ fontSize: "0.75rem", color: "#7C3AED" }}
              onClick={() => {
                const now = new Date();
                const iso = now.toISOString().slice(0, 10);
                onChange(iso);
                setOpen(false);
              }}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
