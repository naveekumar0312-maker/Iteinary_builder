import React from "react";
import { useSearchParams } from "react-router-dom";
import { MasterDataPage, type MasterType } from "./MasterDataPage";

const TABS: { key: MasterType; label: string; icon: string }[] = [
  { key: "destinations", label: "Destinations", icon: "bi-geo-alt" },
  { key: "tourist_places", label: "Tourist Places", icon: "bi-camera" },
  { key: "hotels", label: "Hotels", icon: "bi-building" },
  { key: "vehicles", label: "Vehicles", icon: "bi-car-front" },
  { key: "restaurants", label: "Restaurants", icon: "bi-cup-hot" },
  { key: "activities", label: "Activities", icon: "bi-compass" },
  { key: "packages", label: "Packages", icon: "bi-box-seam" },
];

export const MasterDataHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("tab") as MasterType | null;
  const activeTab: MasterType = TABS.some((t) => t.key === raw) ? (raw as MasterType) : "destinations";

  return (
    <div>
      <div className="saas-card p-2 mb-4 d-flex flex-wrap gap-1">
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

      <MasterDataPage type={activeTab} />
    </div>
  );
};
