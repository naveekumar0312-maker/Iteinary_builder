import React from "react";
import { useSearchParams } from "react-router-dom";
import { SharedLinksPage } from "../sharing/SharedLinksPage";
import { TemplatesPage } from "../templates/TemplatesPage";
import { ItinerariesListPage } from "./ItinerariesListPage";

const TABS = [
  { key: "itineraries", label: "All Itineraries", icon: "bi-map" },
  { key: "shared-links", label: "Shared Links", icon: "bi-link-45deg" },
  { key: "templates", label: "Templates", icon: "bi-layout-text-window-reverse" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export const ItinerariesHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("tab") as TabKey | null;
  const activeTab: TabKey = TABS.some((t) => t.key === raw) ? (raw as TabKey) : "itineraries";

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

      {activeTab === "itineraries" && <ItinerariesListPage />}
      {activeTab === "shared-links" && <SharedLinksPage />}
      {activeTab === "templates" && <TemplatesPage />}
    </div>
  );
};
