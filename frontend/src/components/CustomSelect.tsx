import React, { useEffect, useRef, useState } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = "Select...",
  className = "",
  style,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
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

  const selected = options.find((o) => o.value === value);
  const filtered =
    options.length > 8 && search.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(search.toLowerCase()))
      : options;

  return (
    <div ref={ref} className={`position-relative ${className}`} style={style}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="form-select form-select-sm text-start d-flex align-items-center justify-content-between w-100"
        style={{
          borderRadius: 10,
          border: open ? "1.5px solid #7C3AED" : "1px solid #E2E8F0",
          backgroundColor: "#F8FAFC",
          boxShadow: open ? "0 0 0 3px rgba(124, 58, 237, 0.12)" : "none",
          cursor: "pointer",
        }}
      >
        <span className={selected ? "text-dark text-truncate" : "text-muted text-truncate"}>
          {selected ? selected.label : placeholder}
        </span>
      </button>

      {open && (
        <div
          className="position-absolute start-0 w-100 bg-white border shadow-lg mt-1 p-1"
          style={{
            zIndex: 1055,
            borderRadius: 12,
            borderColor: "#EEF2F6",
            maxHeight: 250,
            overflowY: "auto",
            minWidth: 200,
          }}
        >
          {options.length > 8 && (
            <div className="p-1 mb-1">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="px-3 py-2 small text-muted">No options</div>
          ) : (
            filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setSearch("");
                  }}
                  className="btn btn-sm w-100 text-start px-3 py-2 border-0 mb-1"
                  style={{
                    borderRadius: 8,
                    backgroundColor: isSelected ? "#F3E8FF" : "transparent",
                    color: isSelected ? "#7C3AED" : "#1E293B",
                    fontWeight: isSelected ? 600 : 400,
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = "#F8FAFC";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  {opt.label}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
