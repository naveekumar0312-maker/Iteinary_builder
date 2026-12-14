import React from "react";
import { useSearchParams } from "react-router-dom";
import { EmployeesPage } from "../employees/EmployeesPage";
import { SettingsPage } from "./SettingsPage";
import { TrashPage } from "./TrashPage";

const TABS = [
  { key: "company", label: "Company & Bank Settings", icon: "bi-gear" },
  { key: "employees", label: "Employees", icon: "bi-person-badge" },
  { key: "trash", label: "Trash (10-Day)", icon: "bi-trash" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export const SettingsHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("tab") as TabKey | null;
  const activeTab: TabKey = TABS.some((t) => t.key === raw) ? (raw as TabKey) : "company";

  return (
    <div>
      <div className="saas-card p-2 mb-4 d-inline-flex flex-wrap gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSearchParams({ tab: tab.key })}
            className={`btn btn-sm d-flex align-items-center gap-2 ${
              activeTab === tab.key ? "btn-navy" : "btn-light text-muted"
            }`}
          >
            <i className={`bi ${tab.icon}`} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === "company" && <SettingsPage />}
      {activeTab === "employees" && <EmployeesPage />}
      {activeTab === "trash" && <TrashPage />}
    </div>
  );
};
