import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomSelect } from "../../components/CustomSelect";
import { api } from "../../services/api";
import type { Customer, Employee } from "../../types";

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<Partial<Customer>>({ name: "", mobile: "", email: "", address: "", notes: "" });

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/customers/", { params: search ? { search } : {} });
      setCustomers(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get("/employees/", { params: { page_size: 200 } }).then((res) => setEmployees(res.data.results || res.data));
  }, []);

  useEffect(() => {
    const t = setTimeout(fetchCustomers, 250);
    return () => clearTimeout(t);
  }, [search]);

  const openModal = (cust?: Customer) => {
    setEditing(cust || null);
    setForm(cust || { name: "", mobile: "", email: "", address: "", followup_employee: null, notes: "", is_active: true });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await api.patch(`/customers/${editing.id}/`, form);
    } else {
      await api.post("/customers/", form);
    }
    setShowModal(false);
    fetchCustomers();
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await api.delete(`/customers/${deleteId}/`);
    setDeleteId(null);
    fetchCustomers();
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold text-navy mb-0">Customers</h4>
          <p className="text-muted small mb-0">Manage customer profiles and follow-up advisors</p>
        </div>
        <button className="btn btn-navy btn-sm" onClick={() => openModal()}>
          <i className="bi bi-plus-lg me-1" /> Add Customer
        </button>
      </div>

      <div className="saas-card p-3 mb-3">
        <input
          type="text"
          className="form-control form-control-sm"
          placeholder="Search by name, mobile, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
                  <th>Mobile &amp; Email</th>
                  <th>Follow-up Advisor</th>
                  <th>Itineraries</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} style={{ cursor: "pointer" }} onClick={() => openModal(c)}>
                    <td>
                      <button type="button" className="app-link-btn" onClick={() => setViewing(c)}>
                        {c.name}
                      </button>
                    </td>
                    <td>
                      <div>{c.mobile}</div>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{c.email || "-"}</div>
                    </td>
                    <td>{c.followup_employee_name || "-"}</td>
                    <td><span className="badge bg-light text-navy border">{c.itinerary_count ?? 0}</span></td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-sm btn-outline-secondary me-1" title="View Details" onClick={() => setViewing(c)}>
                        <i className="bi bi-eye" />
                      </button>
                      <button className="btn btn-sm btn-outline-success me-1" title="New Itinerary" onClick={() => navigate(`/itineraries/new?customer=${c.id}`)}>
                        <i className="bi bi-plus-circle" />
                      </button>
                      <button className="btn btn-sm btn-outline-primary me-1" title="Edit" onClick={() => openModal(c)}>
                        <i className="bi bi-pencil" />
                      </button>
                      <button className="btn btn-sm btn-outline-danger" title="Delete" onClick={() => setDeleteId(c.id)}>
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-muted py-4">No customers found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">{editing ? "Edit Customer" : "Add Customer"}</h6>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Customer Name *</label>
                    <input className="form-control form-control-sm" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Mobile Number *</label>
                    <input className="form-control form-control-sm" value={form.mobile || ""} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Email</label>
                    <input type="email" className="form-control form-control-sm" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Follow-up Employee</label>
                    <CustomSelect
                      value={form.followup_employee ? String(form.followup_employee) : ""}
                      placeholder="Select Employee"
                      options={[
                        { value: "", label: "Select Employee" },
                        ...employees.map((emp) => ({
                          value: String(emp.id),
                          label: `${emp.full_name} (${emp.employee_code})`,
                        })),
                      ]}
                      onChange={(val) => setForm({ ...form, followup_employee: val ? Number(val) : null })}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-medium">Address</label>
                    <textarea rows={2} className="form-control form-control-sm" value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-medium">Internal Notes</label>
                    <textarea rows={2} className="form-control form-control-sm" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-navy btn-sm">Save Customer</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {viewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">
                  <i className="bi bi-person-circle me-2 text-teal" />
                  {viewing.name}
                </h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                <div className="row g-2">
                  <div className="col-6"><strong>Mobile:</strong> <a href={`tel:${viewing.mobile}`}>{viewing.mobile}</a></div>
                  <div className="col-6"><strong>Email:</strong> {viewing.email ? <a href={`mailto:${viewing.email}`}>{viewing.email}</a> : "-"}</div>
                  <div className="col-6"><strong>Follow-up Advisor:</strong> {viewing.followup_employee_name || "-"}</div>
                  <div className="col-6"><strong>Itineraries:</strong> {viewing.itinerary_count ?? 0}</div>
                  <div className="col-12"><strong>Address:</strong> {viewing.address || "-"}</div>
                  <div className="col-12"><strong>Internal Notes:</strong> {viewing.notes || "-"}</div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                <button type="button" className="btn btn-navy btn-sm" onClick={() => { const c = viewing; setViewing(null); openModal(c); }}>Edit Customer</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        show={deleteId !== null}
        title="Delete Customer"
        message="Are you sure you want to delete this customer?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
