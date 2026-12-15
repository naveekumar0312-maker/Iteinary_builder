import React, { useEffect, useState } from "react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomSelect } from "../../components/CustomSelect";
import { ExcelImportModal } from "../../components/ExcelImportModal";
import { useAuth } from "../../hooks/useAuth";
import { api, formatINR } from "../../services/api";
import type { Destination } from "../../types";

export type MasterType =
  | "destinations"
  | "tourist_places"
  | "hotels"
  | "vehicles"
  | "restaurants"
  | "activities"
  | "packages";

interface MasterConfig {
  title: string;
  endpoint: string;
  importModule: MasterType;
  supportsMultiImages?: boolean;
  singleImageField?: string;
}

const CONFIGS: Record<MasterType, MasterConfig> = {
  destinations: { title: "Destinations", endpoint: "/master/destinations/", importModule: "destinations", singleImageField: "cover_image" },
  tourist_places: { title: "Tourist Places", endpoint: "/master/tourist-places/", importModule: "tourist_places", supportsMultiImages: true },
  hotels: { title: "Hotels", endpoint: "/master/hotels/", importModule: "hotels", supportsMultiImages: true },
  vehicles: { title: "Vehicles", endpoint: "/master/vehicles/", importModule: "vehicles", supportsMultiImages: true },
  restaurants: { title: "Restaurants", endpoint: "/master/restaurants/", importModule: "restaurants", singleImageField: "image" },
  activities: { title: "Activities", endpoint: "/master/activities/", importModule: "activities", singleImageField: "image" },
  packages: { title: "Packages", endpoint: "/master/packages/", importModule: "packages", singleImageField: "image" },
};

export const MasterDataPage: React.FC<{ type: MasterType }> = ({ type }) => {
  const cfg = CONFIGS[type];
  const { hasRole } = useAuth();
  const canEdit = hasRole("SUPER_ADMIN", "EMPLOYEE");

  const [items, setItems] = useState<any[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [destFilter, setDestFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [viewing, setViewing] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<any>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [multiFiles, setMultiFiles] = useState<FileList | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.is_active = statusFilter;
      if (destFilter && type !== "destinations" && type !== "vehicles") params.destination = destFilter;
      const res = await api.get(cfg.endpoint, { params });
      setItems(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get("/master/destinations/", { params: { page_size: 200 } }).then((res) => {
      setDestinations(res.data.results || res.data);
    });
  }, []);

  useEffect(() => {
    setSearch("");
    setStatusFilter("");
    setDestFilter("");
    fetchItems();
  }, [type]);

  useEffect(() => {
    const t = setTimeout(fetchItems, 250);
    return () => clearTimeout(t);
  }, [search, statusFilter, destFilter]);

  const openCreate = () => {
    setEditing(null);
    setImageFile(null);
    setMultiFiles(null);
    setError("");
    setForm({
      is_active: true,
      country: "India",
      seating_capacity: 4,
      facilities_text: "",
      included_services_text: "",
      room_category: "Deluxe",
      sharing_type: "2 Sharing Basis",
      room_price: 0,
      meal_plan: "Breakfast only",
    });
    setShowModal(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setImageFile(null);
    setMultiFiles(null);
    setError("");
    const firstRoom = item.room_types?.[0];
    setForm({
      ...item,
      facilities_text: (item.facilities || []).join(", "),
      included_services_text: (item.included_services || []).join(", "),
      room_category: firstRoom?.room_category || "Deluxe",
      sharing_type: firstRoom?.sharing_type || "2 Sharing",
      room_price: firstRoom?.season_price ?? firstRoom?.price ?? 0,
      season_price: firstRoom?.season_price ?? firstRoom?.price ?? 0,
      off_season_price: firstRoom?.off_season_price ?? 0,
      star_rating: firstRoom?.star_rating || "3 Star",
      extra_bed: Boolean(firstRoom?.extra_bed),
      mattress: Boolean(firstRoom?.mattress),
      meal_plan: firstRoom?.meal_plan || "CP - Breakfast",
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      let savedId = editing?.id;
      const payload: any = { ...form };

      if (type === "hotels") {
        payload.facilities = (form.facilities_text || "").split(",").map((s: string) => s.trim()).filter(Boolean);
        if (form.room_category) {
          payload.room_types = [
            {
              room_category: form.room_category,
              sharing_type: form.sharing_type || "2 Sharing",
              price: Number(form.season_price ?? form.room_price ?? 0),
              season_price: Number(form.season_price ?? form.room_price ?? 0),
              off_season_price: Number(form.off_season_price ?? 0),
              star_rating: form.star_rating || "3 Star",
              extra_bed: Boolean(form.extra_bed),
              mattress: Boolean(form.mattress),
              meal_plan: form.meal_plan || "CP - Breakfast",
            },
          ];
        }
      }
      if (type === "packages") {
        payload.included_services = (form.included_services_text || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      }

      if (cfg.singleImageField && imageFile) {
        const fd = new FormData();
        Object.keys(payload).forEach((k) => {
          if (payload[k] !== undefined && payload[k] !== null && k !== cfg.singleImageField && typeof payload[k] !== "object") {
            fd.append(k, String(payload[k]));
          }
        });
        if (Array.isArray(payload.included_services)) {
          fd.append("included_services", JSON.stringify(payload.included_services));
        }
        fd.append(cfg.singleImageField, imageFile);
        const res = editing
          ? await api.patch(`${cfg.endpoint}${editing.id}/`, fd, { headers: { "Content-Type": "multipart/form-data" } })
          : await api.post(cfg.endpoint, fd, { headers: { "Content-Type": "multipart/form-data" } });
        savedId = res.data.id;
      } else {
        delete payload.cover_image;
        delete payload.image;
        delete payload.images;
        const res = editing
          ? await api.patch(`${cfg.endpoint}${editing.id}/`, payload)
          : await api.post(cfg.endpoint, payload);
        savedId = res.data.id;
      }

      if (cfg.supportsMultiImages && multiFiles && multiFiles.length > 0 && savedId) {
        const fd = new FormData();
        Array.from(multiFiles).forEach((f) => fd.append("images", f));
        await api.post(`${cfg.endpoint}${savedId}/upload-image/`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }

      setShowModal(false);
      fetchItems();
    } catch (err: any) {
      setError(JSON.stringify(err.response?.data || "Failed to save record."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await api.delete(`${cfg.endpoint}${deleteId}/`);
    setDeleteId(null);
    fetchItems();
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold text-navy mb-0">{cfg.title}</h4>
          <p className="text-muted small mb-0">Manage {cfg.title.toLowerCase()} master data</p>
        </div>
        {canEdit && (
          <div className="d-flex gap-2">
            <button className="btn btn-outline-secondary btn-sm" onClick={() => setShowImport(true)}>
              <i className="bi bi-file-earmark-excel me-1 text-success" /> Excel Import
            </button>
            <button className="btn btn-navy btn-sm" onClick={openCreate}>
              <i className="bi bi-plus-lg me-1" /> Add {cfg.title.slice(0, -1)}
            </button>
          </div>
        )}
      </div>

      <div className="saas-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-md-5">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder={`Search ${cfg.title.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {type !== "destinations" && type !== "vehicles" && (
            <div className="col-md-4">
              <CustomSelect
                value={destFilter}
                placeholder="All Destinations"
                options={[
                  { value: "", label: "All Destinations" },
                  ...destinations.map((d) => ({ value: String(d.id), label: d.name })),
                ]}
                onChange={(val) => setDestFilter(val)}
              />
            </div>
          )}
          <div className="col-md-3">
            <CustomSelect
              value={statusFilter}
              placeholder="All Status"
              options={[
                { value: "", label: "All Status" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ]}
              onChange={(val) => setStatusFilter(val)}
            />
          </div>
        </div>
      </div>

      <div className="saas-card p-3">
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-navy" /></div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} style={{ cursor: "pointer" }} onClick={() => openEdit(item)}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {(item.cover_image || item.image || item.images?.[0]?.image) && (
                          <img
                            src={item.cover_image || item.image || item.images[0].image}
                            alt={item.name}
                            className="rounded"
                            style={{ width: 42, height: 32, objectFit: "cover" }}
                          />
                        )}
                        <div>
                          <button type="button" className="app-link-btn" onClick={() => setViewing(item)}>
                            {item.name}
                          </button>
                          {item.destination_name && (
                            <div className="text-muted" style={{ fontSize: "0.75rem" }}>{item.destination_name}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-muted">
                      {type === "destinations" && `${item.state}${item.state ? ", " : ""}${item.country}`}
                      {type === "tourist_places" && `${item.location || "-"} (${item.approximate_duration || "-"})`}
                      {type === "hotels" && `${item.address || "-"} • ${item.room_types?.[0]?.room_category || "Standard"}`}
                      {type === "vehicles" && `${item.vehicle_type} • ${item.seating_capacity} Seater • ${formatINR(item.base_price)}`}
                      {type === "restaurants" && (item.food_category || "-")}
                      {type === "activities" && formatINR(item.price)}
                      {type === "packages" && `${item.duration} • ${formatINR(item.package_price)}`}
                    </td>
                    <td>
                      <span className={`badge ${item.is_active ? "bg-success" : "bg-secondary"}`}>
                        {item.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-sm btn-outline-secondary me-1" title="View Details" onClick={() => setViewing(item)}>
                        <i className="bi bi-eye" />
                      </button>
                      <button className="btn btn-sm btn-outline-primary me-1" title="Edit" onClick={() => openEdit(item)}>
                        <i className="bi bi-pencil" />
                      </button>
                      {canEdit && (
                        <button className="btn btn-sm btn-outline-danger" title="Delete" onClick={() => setDeleteId(item.id)}>
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-muted py-4">No records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">
                  {editing ? `Edit ${cfg.title.slice(0, -1)}` : `Add ${cfg.title.slice(0, -1)}`}
                </h6>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body" style={{ maxHeight: "70vh", overflowY: "auto" }}>
                  {error && <div className="alert alert-danger small py-2">{error}</div>}
                  <div className="row g-3">
                    {type !== "destinations" && type !== "vehicles" && (
                      <div className="col-md-6">
                        <label className="form-label small fw-medium">Destination *</label>
                        <CustomSelect
                          value={form.destination ? String(form.destination) : ""}
                          placeholder="Select destination"
                          options={[
                            { value: "", label: "Select destination" },
                            ...destinations.map((d) => ({ value: String(d.id), label: d.name })),
                          ]}
                          onChange={(val) => setForm({ ...form, destination: val ? Number(val) : "" })}
                        />
                      </div>
                    )}
                    <div className="col-md-6">
                      <label className="form-label small fw-medium">Name *</label>
                      <input
                        className="form-control form-control-sm"
                        value={form.name || ""}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        required
                      />
                    </div>

                    {type === "destinations" && (
                      <>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">State</label>
                          <input className="form-control form-control-sm" value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value })} />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Country</label>
                          <input className="form-control form-control-sm" value={form.country || "India"} onChange={(e) => setForm({ ...form, country: e.target.value })} />
                        </div>
                      </>
                    )}

                    {type === "tourist_places" && (
                      <>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Location</label>
                          <input className="form-control form-control-sm" value={form.location || ""} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Visiting Duration</label>
                          <input className="form-control form-control-sm" value={form.approximate_duration || ""} onChange={(e) => setForm({ ...form, approximate_duration: e.target.value })} />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Opening Hours</label>
                          <input className="form-control form-control-sm" value={form.opening_hours || ""} onChange={(e) => setForm({ ...form, opening_hours: e.target.value })} />
                        </div>
                      </>
                    )}

                    {type === "hotels" && (
                      <>
                        <div className="col-md-6">
                          <label className="form-label small fw-medium">City / Place</label>
                          <input className="form-control form-control-sm" placeholder="e.g. Alleppey, Munnar, Ooty" value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-medium">Address</label>
                          <input className="form-control form-control-sm" value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-medium">Facilities (comma separated)</label>
                          <input className="form-control form-control-sm" value={form.facilities_text || ""} onChange={(e) => setForm({ ...form, facilities_text: e.target.value })} />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Star Rating / Type</label>
                          <CustomSelect
                            value={form.star_rating || "3 Star"}
                            options={["3 Star", "4 Star", "5 Star", "Heritage", "Houseboat", "Camp / Tent"].map((v) => ({ value: v, label: v }))}
                            onChange={(val) => setForm({ ...form, star_rating: String(val) })}
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Room Category</label>
                          <CustomSelect
                            value={form.room_category || "Deluxe"}
                            options={["Standard", "Deluxe", "Super Deluxe", "Suite", "Club Room"].map((v) => ({ value: v, label: v }))}
                            onChange={(val) => setForm({ ...form, room_category: String(val) })}
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Sharing Basis</label>
                          <CustomSelect
                            value={form.sharing_type || "2 Sharing"}
                            options={["Single", "2 Sharing", "3 Sharing", "4 Sharing"].map((v) => ({ value: v, label: v }))}
                            onChange={(val) => setForm({ ...form, sharing_type: String(val) })}
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Meal Plan</label>
                          <CustomSelect
                            value={form.meal_plan || "CP - Breakfast"}
                            options={["EP - Room Only", "CP - Breakfast", "MAP - Breakfast & Dinner", "AP - All Meals"].map((v) => ({ value: v, label: v }))}
                            onChange={(val) => setForm({ ...form, meal_plan: String(val) })}
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Seasonable Rate (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.season_price ?? form.room_price ?? 0} onChange={(e) => setForm({ ...form, season_price: e.target.value, room_price: e.target.value })} />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Non-Seasonable Rate (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.off_season_price ?? 0} onChange={(e) => setForm({ ...form, off_season_price: e.target.value })} />
                        </div>
                        <div className="col-12 d-flex gap-4 pt-1">
                          <label className="form-check-label d-inline-flex align-items-center gap-2 small fw-medium" style={{ cursor: "pointer" }}>
                            <input type="checkbox" className="form-check-input m-0" checked={Boolean(form.extra_bed)} onChange={(e) => setForm({ ...form, extra_bed: e.target.checked })} />
                            Extra Bed
                          </label>
                          <label className="form-check-label d-inline-flex align-items-center gap-2 small fw-medium" style={{ cursor: "pointer" }}>
                            <input type="checkbox" className="form-check-input m-0" checked={Boolean(form.mattress)} onChange={(e) => setForm({ ...form, mattress: e.target.checked })} />
                            Mattress
                          </label>
                        </div>
                      </>
                    )}

                    {type === "vehicles" && (
                      <>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Vehicle Type *</label>
                          <input className="form-control form-control-sm" value={form.vehicle_type || ""} onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })} required />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Seating Capacity</label>
                          <input type="number" className="form-control form-control-sm" value={form.seating_capacity || 4} onChange={(e) => setForm({ ...form, seating_capacity: Number(e.target.value) })} />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small fw-medium">Base Price (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.base_price || 0} onChange={(e) => setForm({ ...form, base_price: e.target.value })} />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Day Rent (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.day_rent ?? 0} onChange={(e) => setForm({ ...form, day_rent: e.target.value })} />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Per KM (&le;400)</label>
                          <input type="number" className="form-control form-control-sm" value={form.per_km_rate ?? 0} onChange={(e) => setForm({ ...form, per_km_rate: e.target.value })} />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Per KM (&gt;400)</label>
                          <input type="number" className="form-control form-control-sm" value={form.above_400_per_km ?? 0} onChange={(e) => setForm({ ...form, above_400_per_km: e.target.value })} />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Driver Bata (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.driver_bata ?? 0} onChange={(e) => setForm({ ...form, driver_bata: e.target.value })} />
                        </div>
                        <div className="col-12">
                          <label className="form-label small fw-medium">Pricing Details</label>
                          <input className="form-control form-control-sm" value={form.pricing_details || ""} onChange={(e) => setForm({ ...form, pricing_details: e.target.value })} />
                        </div>
                      </>
                    )}

                    {type === "restaurants" && (
                      <div className="col-md-6">
                        <label className="form-label small fw-medium">Food Category</label>
                        <input className="form-control form-control-sm" value={form.food_category || ""} onChange={(e) => setForm({ ...form, food_category: e.target.value })} />
                      </div>
                    )}

                    {type === "activities" && (
                      <div className="col-md-6">
                        <label className="form-label small fw-medium">Price (₹)</label>
                        <input type="number" className="form-control form-control-sm" value={form.price || 0} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                      </div>
                    )}

                    {type === "packages" && (
                      <>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Duration *</label>
                          <input className="form-control form-control-sm" placeholder="2 Nights / 3 Days" value={form.duration || ""} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small fw-medium">Package Price (₹)</label>
                          <input type="number" className="form-control form-control-sm" value={form.package_price || 0} onChange={(e) => setForm({ ...form, package_price: e.target.value })} />
                        </div>
                        <div className="col-12">
                          <label className="form-label small fw-medium">Included Services (comma separated)</label>
                          <input className="form-control form-control-sm" value={form.included_services_text || ""} onChange={(e) => setForm({ ...form, included_services_text: e.target.value })} />
                        </div>
                      </>
                    )}

                    <div className="col-12">
                      <label className="form-label small fw-medium">Description</label>
                      <textarea rows={2} className="form-control form-control-sm" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    </div>

                    <div className="col-md-6 d-flex align-items-end">
                      <div className="form-check form-switch">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={form.is_active ?? true}
                          onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                        />
                        <label className="form-check-label small">Active</label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={saving}>
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">{viewing.name}</h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                {(viewing.cover_image || viewing.image || viewing.images?.length > 0) && (
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    {viewing.cover_image && <img src={viewing.cover_image} alt="" className="rounded border" style={{ height: 110, objectFit: "cover" }} />}
                    {viewing.image && <img src={viewing.image} alt="" className="rounded border" style={{ height: 110, objectFit: "cover" }} />}
                    {(viewing.images || []).map((im: any) => (
                      <img key={im.id} src={im.image} alt="" className="rounded border" style={{ height: 110, objectFit: "cover" }} />
                    ))}
                  </div>
                )}
                <div className="row g-2">
                  {viewing.destination_name && <div className="col-md-6"><strong>Destination:</strong> {viewing.destination_name}</div>}
                  {viewing.state && <div className="col-md-6"><strong>State / Country:</strong> {viewing.state}, {viewing.country}</div>}
                  {viewing.location && <div className="col-md-6"><strong>Location:</strong> {viewing.location}</div>}
                  {viewing.approximate_duration && <div className="col-md-6"><strong>Duration:</strong> {viewing.approximate_duration}</div>}
                  {viewing.opening_hours && <div className="col-md-6"><strong>Opening Hours:</strong> {viewing.opening_hours}</div>}
                  {viewing.address && <div className="col-md-12"><strong>Address:</strong> {viewing.address}</div>}
                  {viewing.vehicle_type && <div className="col-md-6"><strong>Type:</strong> {viewing.vehicle_type} ({viewing.seating_capacity} Seater)</div>}
                  {viewing.base_price !== undefined && <div className="col-md-6"><strong>Base Price:</strong> {formatINR(viewing.base_price)}</div>}
                  {viewing.food_category && <div className="col-md-6"><strong>Food Category:</strong> {viewing.food_category}</div>}
                  {viewing.price !== undefined && <div className="col-md-6"><strong>Price:</strong> {formatINR(viewing.price)}</div>}
                  {viewing.duration && <div className="col-md-6"><strong>Duration:</strong> {viewing.duration}</div>}
                  {viewing.package_price !== undefined && <div className="col-md-6"><strong>Package Price:</strong> {formatINR(viewing.package_price)}</div>}
                  {viewing.facilities?.length > 0 && (
                    <div className="col-12"><strong>Facilities:</strong> {viewing.facilities.join(", ")}</div>
                  )}
                  {viewing.included_services?.length > 0 && (
                    <div className="col-12"><strong>Included Services:</strong> {viewing.included_services.join(", ")}</div>
                  )}
                  {viewing.room_types?.length > 0 && (
                    <div className="col-12">
                      <strong>Room Categories:</strong>
                      <div className="mt-1 d-flex flex-column gap-1">
                        {viewing.room_types.map((rt: any, idx: number) => (
                          <div key={idx} className="small text-dark">
                            &bull; <strong>{rt.star_rating || "3 Star"}</strong> &mdash; {rt.room_category} ({rt.sharing_type}, {rt.meal_plan}) |{" "}
                            <span className="text-success fw-semibold">Season: {formatINR(rt.season_price ?? rt.price ?? 0)}</span> |{" "}
                            <span className="text-primary fw-semibold">Non-Season: {formatINR(rt.off_season_price ?? 0)}</span>
                            {(rt.extra_bed || rt.mattress) && (
                              <span className="text-muted"> [{[rt.extra_bed && "Extra Bed", rt.mattress && "Mattress"].filter(Boolean).join(", ")}]</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {viewing.description && <div className="col-12 mt-2"><strong>Description:</strong><p className="text-muted mb-0">{viewing.description}</p></div>}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                {canEdit && (
                  <button type="button" className="btn btn-navy btn-sm" onClick={() => { const it = viewing; setViewing(null); openEdit(it); }}>Edit</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <ExcelImportModal
          module={cfg.importModule}
          title={cfg.title}
          onClose={() => setShowImport(false)}
          onSuccess={fetchItems}
        />
      )}
      <ConfirmModal
        show={deleteId !== null}
        title={`Delete ${cfg.title.slice(0, -1)}`}
        message="Are you sure you want to delete this record?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
