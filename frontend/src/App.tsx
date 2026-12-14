import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, ProtectedRoute } from "./hooks/useAuth";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { LoginPage } from "./modules/auth/LoginPage";
import { CustomersPage } from "./modules/customers/CustomersPage";
import { DashboardPage } from "./modules/dashboard/DashboardPage";
import { ItinerariesHubPage } from "./modules/itineraries/ItinerariesHubPage";
import { ItineraryBuilderPage } from "./modules/itineraries/ItineraryBuilderPage";
import { MasterDataHubPage } from "./modules/master/MasterDataHubPage";
import { PublicItineraryPage } from "./modules/public_site/PublicItineraryPage";
import { ReportsPage } from "./modules/reports/ReportsPage";
import { SettingsHubPage } from "./modules/settings/SettingsHubPage";

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Customer-Facing Itinerary Website (No Login Required) */}
          <Route path="/t/:token" element={<PublicItineraryPage />} />

          {/* Internal Auth */}
          <Route path="/login" element={<LoginPage />} />

          {/* Internal SaaS Dashboard */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="itineraries" element={<ItinerariesHubPage />} />
            <Route path="itineraries/new" element={<ItineraryBuilderPage />} />
            <Route path="itineraries/:id/edit" element={<ItineraryBuilderPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="master" element={<MasterDataHubPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route
              path="settings"
              element={
                <ProtectedRoute roles={["SUPER_ADMIN"]}>
                  <SettingsHubPage />
                </ProtectedRoute>
              }
            />

            {/* Backwards-compatible redirects into tabbed hubs */}
            <Route path="shared-links" element={<Navigate to="/itineraries?tab=shared-links" replace />} />
            <Route path="templates" element={<Navigate to="/itineraries?tab=templates" replace />} />
            <Route path="destinations" element={<Navigate to="/master?tab=destinations" replace />} />
            <Route path="tourist-places" element={<Navigate to="/master?tab=tourist_places" replace />} />
            <Route path="hotels" element={<Navigate to="/master?tab=hotels" replace />} />
            <Route path="vehicles" element={<Navigate to="/master?tab=vehicles" replace />} />
            <Route path="restaurants" element={<Navigate to="/master?tab=restaurants" replace />} />
            <Route path="activities" element={<Navigate to="/master?tab=activities" replace />} />
            <Route path="packages" element={<Navigate to="/master?tab=packages" replace />} />
            <Route path="employees" element={<Navigate to="/settings?tab=employees" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
