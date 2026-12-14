import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { IdleLogoutGuard } from "../components/IdleLogoutGuard";
import { useAuth } from "../hooks/useAuth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "bi-speedometer2" },
  { to: "/itineraries", label: "Itineraries", icon: "bi-map" },
  { to: "/customers", label: "Customers", icon: "bi-people" },
  { to: "/master", label: "Master Data", icon: "bi-collection" },
  { to: "/reports", label: "Reports", icon: "bi-bar-chart-line" },
  { to: "/settings", label: "Settings", icon: "bi-gear", roles: ["SUPER_ADMIN"] },
];

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("sidebar_collapsed") === "true"
  );

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar_collapsed", String(next));
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="saas-wrapper">
      {sidebarOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50 d-lg-none"
          style={{ zIndex: 1035 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`saas-sidebar ${sidebarOpen ? "open" : ""} ${collapsed ? "collapsed" : ""}`}>
        <div className="px-3 py-3 border-bottom d-flex align-items-center justify-content-between">
          <div className={collapsed ? "mx-auto" : ""}>
            <img
              src={collapsed ? "/favicon.ico" : "/aspire-logo.png"}
              alt="Aspire Holidays"
              style={
                collapsed
                  ? { width: 32, height: 32, objectFit: "contain" }
                  : { maxHeight: 42, maxWidth: 175, objectFit: "contain" }
              }
            />
          </div>
          <button
            className="btn btn-sm btn-light d-lg-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <nav className="flex-grow-1 overflow-auto p-2">
          {NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.role))).map(
            (item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={item.label}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                <i className={`bi ${item.icon}`} />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            )
          )}
        </nav>

        <div className="p-3 border-top bg-light">
          {collapsed ? (
            <div className="text-center">
              <button
                onClick={handleLogout}
                title="Logout"
                className="btn btn-sm btn-outline-danger py-1 px-2"
              >
                <i className="bi bi-box-arrow-right" />
              </button>
            </div>
          ) : (
            <div className="p-2 rounded-3 bg-white border shadow-sm">
              <div className="d-flex align-items-center gap-2 mb-2">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                  style={{
                    width: 34,
                    height: 34,
                    fontSize: "0.85rem",
                    background: "linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)",
                  }}
                >
                  {(user?.full_name || "U").charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <div className="fw-semibold text-navy text-truncate" style={{ fontSize: "0.88rem", lineHeight: 1.2 }}>
                    {user?.full_name}
                  </div>
                  <span
                    className="badge mt-1"
                    style={{
                      fontSize: "0.65rem",
                      backgroundColor: "rgba(124, 58, 237, 0.1)",
                      color: "#7C3AED",
                      fontWeight: 600,
                    }}
                  >
                    {user?.role.replace("_", " ")}
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="btn btn-sm w-100 fw-semibold d-flex align-items-center justify-content-center gap-1"
                style={{
                  backgroundColor: "#FEF2F2",
                  color: "#DC2626",
                  border: "1px solid #FECACA",
                  borderRadius: "8px",
                  fontSize: "0.8rem",
                  padding: "5px 10px",
                }}
              >
                <i className="bi bi-box-arrow-right" />
                Logout
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className={`saas-main ${collapsed ? "collapsed" : ""}`}>
        <header className="saas-topbar">
          <div className="d-flex align-items-center gap-2">
            <button
              className="btn btn-light btn-sm d-lg-none"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <button
              type="button"
              className="btn btn-light btn-sm d-none d-lg-inline-flex align-items-center"
              onClick={toggleCollapse}
              title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              aria-label="Toggle sidebar"
            >
              <i className={`bi ${collapsed ? "bi-layout-sidebar-inset" : "bi-layout-sidebar"} fs-6 text-navy`} />
            </button>
            <span className="text-muted small d-none d-sm-inline">
              Internal Travel Operations Platform
            </span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button
              className="btn btn-navy btn-sm"
              onClick={() => navigate("/itineraries/new")}
            >
              <i className="bi bi-plus-lg me-1" />
              New Itinerary
            </button>
          </div>
        </header>

        <main className="p-3 p-md-4 flex-grow-1">
          <Outlet />
        </main>
      </div>
      <IdleLogoutGuard onLogout={handleLogout} />
    </div>
  );
};
