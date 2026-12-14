import React, { useEffect, useState } from "react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomSelect } from "../../components/CustomSelect";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../services/api";
import type { Employee, UserRole } from "../../types";

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewing, setViewing] = useState<Employee | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState<any>({});
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await api.get("/employees/");
      setEmployees(res.data.results || res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const openModal = (emp?: Employee) => {
    setEditing(emp || null);
    setError("");
    setForm(
      emp
        ? { ...emp, password: "" }
        : {
            employee_code: (() => {
              const maxNum = employees.reduce((max, e) => {
                const m = String(e.employee_code || "").match(/(\d+)$/);
                return m ? Math.max(max, Number(m[1])) : max;
              }, 0);
              return `EMP-${String(maxNum + 1).padStart(3, "0")}`;
            })(),
            first_name: "",
            last_name: "",
            email: "",
            role: "EMPLOYEE",
            department: "Tours & Holidays",
            designation: "Travel Advisor",
            phone: "",
            can_override_price: false,
            is_active: true,
            password: "",
          }
    );
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = { ...form };
    if (!payload.password) delete payload.password;
    try {
      if (editing) {
        await api.patch(`/employees/${editing.id}/`, payload);
      } else {
        await api.post("/employees/", payload);
      }
      setShowModal(false);
      fetchEmployees();
    } catch (err: any) {
      setError(JSON.stringify(err.response?.data || "Failed to save employee."));
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await api.delete(`/employees/${deleteId}/`);
    setDeleteId(null);
    fetchEmployees();
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold text-navy mb-0">Employees</h4>
          <p className="text-muted small mb-0">Manage internal team access, roles, and pricing permissions</p>
        </div>
        <button className="btn btn-navy btn-sm" onClick={() => openModal()}>
          <i className="bi bi-person-plus me-1" /> Add Employee
        </button>
      </div>

      <div className="saas-card p-3">
        {loading ? (
          <div className="text-center py-4"><div className="spinner-border spinner-border-sm text-navy" /></div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Code</th>
                  <th>Name &amp; Email</th>
                  <th>Role</th>
                  <th>Designation</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id} style={{ cursor: "pointer" }} onClick={() => openModal(emp)}>
                    <td className="fw-semibold">{emp.employee_code}</td>
                    <td>
                      <button type="button" className="app-link-btn" onClick={() => setViewing(emp)}>
                        {emp.full_name}
                      </button>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{emp.email}</div>
                    </td>
                    <td><span className="badge text-navy" style={{ backgroundColor: "rgba(15, 35, 66, 0.1)" }}>{emp.role}</span></td>
                    <td>{emp.designation}</td>
                    <td>
                      <span className={`badge ${emp.is_active ? "bg-success" : "bg-secondary"}`}>
                        {emp.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-sm btn-outline-secondary me-1" title="View Details" onClick={() => setViewing(emp)}>
                        <i className="bi bi-eye" />
                      </button>
                      {user?.role === "SUPER_ADMIN" && (
                        <>
                          <button className="btn btn-sm btn-outline-primary me-1" title="Edit" onClick={() => openModal(emp)}>
                            <i className="bi bi-pencil" />
                          </button>
                          <button className="btn btn-sm btn-outline-danger" title="Delete" onClick={() => setDeleteId(emp.id)}>
                            <i className="bi bi-trash" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {employees.length > 0 && (
        <div className="saas-card p-4 mt-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h6 className="fw-bold text-navy mb-0">Employee Access Control (Permissions)</h6>
              <small className="text-muted">Control what each employee can access or modify. Super Admin always has full access.</small>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr className="text-muted" style={{ fontSize: "0.75rem" }}>
                  <th>Employee</th>
                  <th className="text-center">Edit Itineraries</th>
                  <th className="text-center">Delete Itineraries</th>
                  <th className="text-center">Handover</th>
                  <th className="text-center">Master Data</th>
                  <th className="text-center">Customers</th>
                  <th className="text-center">Reports</th>
                  <th className="text-center">Price Override</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp: any) => {
                  const perms = emp.permissions || {};
                  const togglePerm = async (key: string, defaultVal: boolean) => {
                    const nextVal = !(perms[key] ?? defaultVal);
                    const nextPerms = { ...perms, [key]: nextVal };
                    setEmployees((prev) => prev.map((e: any) => (e.id === emp.id ? { ...e, permissions: nextPerms } : e)));
                    await api.patch(`/employees/${emp.id}/`, { permissions: nextPerms });
                  };
                  const toggleOverride = async () => {
                    const nextVal = !emp.can_override_price;
                    setEmployees((prev) => prev.map((e: any) => (e.id === emp.id ? { ...e, can_override_price: nextVal } : e)));
                    await api.patch(`/employees/${emp.id}/`, { can_override_price: nextVal });
                  };
                  return (
                    <tr key={`perm-${emp.id}`}>
                      <td className="fw-medium">
                        {emp.full_name || emp.email} <span className="text-muted small">({emp.employee_code})</span>
                      </td>
                      {[
                        { key: "edit_itinerary", def: true },
                        { key: "delete_itinerary", def: false },
                        { key: "handover_itinerary", def: true },
                        { key: "manage_master_data", def: true },
                        { key: "manage_customers", def: true },
                        { key: "view_reports", def: true },
                      ].map((p) => (
                        <td key={p.key} className="text-center">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={perms[p.key] ?? p.def}
                            onChange={() => togglePerm(p.key, p.def)}
                          />
                        </td>
                      ))}
                      <td className="text-center">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={Boolean(emp.can_override_price)}
                          onChange={toggleOverride}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title fw-bold text-navy">{editing ? "Edit Employee" : "Create Employee"}</h6>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body row g-3">
                  {error && <div className="alert alert-danger small py-2">{error}</div>}
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">Employee Code *</label>
                    <input className="form-control form-control-sm" value={form.employee_code || ""} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} required />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">First Name *</label>
                    <input className="form-control form-control-sm" value={form.first_name || ""} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">Last Name</label>
                    <input className="form-control form-control-sm" value={form.last_name || ""} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Email *</label>
                    <input type="email" className="form-control form-control-sm" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-medium">Role</label>
                    <CustomSelect
                      value={form.role || "EMPLOYEE"}
                      options={[
                        { value: "EMPLOYEE", label: "Employee" },
                        ...(user?.role === "SUPER_ADMIN" ? [{ value: "SUPER_ADMIN", label: "Super Admin" }] : []),
                      ]}
                      onChange={(val) => setForm({ ...form, role: val as UserRole })}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">Phone</label>
                    <input className="form-control form-control-sm" value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">Designation</label>
                    <input className="form-control form-control-sm" value={form.designation || ""} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-medium">{editing ? "New Password (optional)" : "Password *"}</label>
                    <div className="input-group input-group-sm">
                      <input type={showPassword ? "text" : "password"} minLength={8} className="form-control form-control-sm" value={form.password || ""} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!editing} />
                      <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPassword((s) => !s)} title={showPassword ? "Hide password" : "Show password"}>
                        <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} />
                      </button>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="form-check form-switch">
                      <input className="form-check-input" type="checkbox" checked={form.can_override_price || false} onChange={(e) => setForm({ ...form, can_override_price: e.target.checked })} />
                      <label className="form-check-label small">Allow Manual Price Override</label>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="form-check form-switch">
                      <input className="form-check-input" type="checkbox" checked={form.is_active ?? true} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                      <label className="form-check-label small">Active</label>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-navy btn-sm">Save Employee</button>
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
                <h6 className="modal-title fw-bold text-navy">{viewing.full_name} ({viewing.employee_code})</h6>
                <button type="button" className="btn-close" onClick={() => setViewing(null)} />
              </div>
              <div className="modal-body small">
                <div className="row g-2">
                  <div className="col-6"><strong>Email:</strong> <a href={`mailto:${viewing.email}`}>{viewing.email}</a></div>
                  <div className="col-6"><strong>Phone:</strong> {viewing.phone || "-"}</div>
                  <div className="col-6"><strong>Role:</strong> {viewing.role}</div>
                  <div className="col-6"><strong>Designation:</strong> {viewing.designation}</div>
                  <div className="col-6"><strong>Department:</strong> {viewing.department}</div>
                  <div className="col-6"><strong>Price Override:</strong> {viewing.can_override_price ? "Allowed" : "Standard"}</div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(null)}>Close</button>
                {user?.role === "SUPER_ADMIN" && (
                  <button type="button" className="btn btn-navy btn-sm" onClick={() => { const e = viewing; setViewing(null); openModal(e); }}>Edit</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        show={deleteId !== null}
        title="Remove Employee"
        message="Are you sure you want to deactivate and remove this employee?"
        confirmLabel="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
