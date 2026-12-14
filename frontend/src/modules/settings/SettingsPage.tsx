import React, { useEffect, useState } from "react";
import { api } from "../../services/api";
import type { BankAccount, CompanySetting } from "../../types";

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<CompanySetting | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    api.get("/itineraries/company-settings/").then((res) => setSettings(res.data));
  }, []);

  if (!settings) {
    return <div className="text-center py-5"><div className="spinner-border text-navy" /></div>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      if (logoFile) {
        const fd = new FormData();
        fd.append("logo", logoFile);
        await api.patch("/itineraries/company-settings/", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }
      const { logo: _logo, ...rest } = settings;
      const res = await api.patch("/itineraries/company-settings/", rest);
      setSettings(res.data);
      setLogoFile(null);
      setSavedMsg("Company settings updated successfully.");
    } finally {
      setSaving(false);
    }
  };

  const addBankAccount = () => {
    const next: BankAccount = {
      id: `bank-${Date.now()}`,
      label: "New Bank Account",
      beneficiary_name: "ASPIRE TOURISM INDIA PVT. LTD.",
      bank_name: "",
      account_no: "",
      ifsc_code: "",
      currency: "INR",
      branch_address: "",
    };
    setSettings({ ...settings, bank_accounts: [...(settings.bank_accounts || []), next] });
  };

  const updateBank = (idx: number, field: keyof BankAccount, val: string) => {
    const updated = [...settings.bank_accounts];
    updated[idx] = { ...updated[idx], [field]: val };
    setSettings({ ...settings, bank_accounts: updated });
  };

  return (
    <div>
      <div className="mb-4">
        <h4 className="fw-bold text-navy mb-0">Company Branding &amp; Policy Settings</h4>
        <p className="text-muted small mb-0">Configure company header/footer, bank accounts, and default terms</p>
      </div>

      {savedMsg && <div className="alert alert-success py-2 small">{savedMsg}</div>}

      <form onSubmit={handleSave} className="d-flex flex-column gap-4">
        <div className="saas-card p-4">
          <h6 className="fw-bold text-navy mb-3">Company Identity &amp; Contact</h6>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-medium">Company Name</label>
              <input className="form-control form-control-sm" value={settings.company_name} onChange={(e) => setSettings({ ...settings, company_name: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">Tagline</label>
              <input className="form-control form-control-sm" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-medium">GSTIN</label>
              <input className="form-control form-control-sm" value={settings.gstin} onChange={(e) => setSettings({ ...settings, gstin: e.target.value })} />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Legal Entity Name</label>
              <input className="form-control form-control-sm" value={settings.legal_entity_name} onChange={(e) => setSettings({ ...settings, legal_entity_name: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Header Services / Taglines (one per line — shown in PDF &amp; Website Header)</label>
              <textarea
                rows={3}
                className="form-control form-control-sm"
                placeholder={"Domestic/International Tours\nCorporate, Family and Honeymoon Tours\nSchool/College Tours\nGroup and Adventure Trips\nTicketing, Passport and Visa Services"}
                value={(settings.services_summary || []).join("\n")}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    services_summary: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                  })
                }
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Company Logo</label>
              <div className="d-flex align-items-center gap-3">
                <img
                  src={settings.logo || "/aspire-logo.png"}
                  alt="Company Logo"
                  className="border rounded p-1 bg-white"
                  style={{ maxHeight: 44, maxWidth: 140, objectFit: "contain" }}
                />
                <input type="file" accept="image/*" className="form-control form-control-sm" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} />
              </div>
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Phone</label>
              <input className="form-control form-control-sm" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Mobile</label>
              <input className="form-control form-control-sm" value={settings.mobile} onChange={(e) => setSettings({ ...settings, mobile: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Email</label>
              <input className="form-control form-control-sm" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-medium">Website</label>
              <input className="form-control form-control-sm" value={settings.website} onChange={(e) => setSettings({ ...settings, website: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Office Address</label>
              <textarea rows={2} className="form-control form-control-sm" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="saas-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-navy mb-0">Configured Bank Accounts</h6>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={addBankAccount}>
              + Add Bank Account
            </button>
          </div>
          <div className="row g-3">
            {(settings.bank_accounts || []).map((bank, idx) => (
              <div key={bank.id} className="col-md-6">
                <div className="border rounded p-3 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small fw-semibold text-navy">{bank.label || `Bank Account #${idx + 1}`}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger py-0 px-2"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          bank_accounts: (settings.bank_accounts || []).filter((_, i) => i !== idx),
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small mb-0">Label</label>
                      <input className="form-control form-control-sm" value={bank.label} onChange={(e) => updateBank(idx, "label", e.target.value)} />
                    </div>
                    <div className="col-6">
                      <label className="form-label small mb-0">Bank Name</label>
                      <input className="form-control form-control-sm" value={bank.bank_name} onChange={(e) => updateBank(idx, "bank_name", e.target.value)} />
                    </div>
                    <div className="col-6">
                      <label className="form-label small mb-0">Account No</label>
                      <input className="form-control form-control-sm" value={bank.account_no} onChange={(e) => updateBank(idx, "account_no", e.target.value)} />
                    </div>
                    <div className="col-6">
                      <label className="form-label small mb-0">IFSC Code</label>
                      <input className="form-control form-control-sm" value={bank.ifsc_code} onChange={(e) => updateBank(idx, "ifsc_code", e.target.value)} />
                    </div>
                    <div className="col-12">
                      <label className="form-label small mb-0">Beneficiary Name</label>
                      <input className="form-control form-control-sm" value={bank.beneficiary_name} onChange={(e) => updateBank(idx, "beneficiary_name", e.target.value)} />
                    </div>
                    <div className="col-12">
                      <label className="form-label small mb-0">Branch Address</label>
                      <input className="form-control form-control-sm" value={bank.branch_address} onChange={(e) => updateBank(idx, "branch_address", e.target.value)} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-end">
          <button type="submit" className="btn btn-navy px-4" disabled={saving}>
            {saving ? "Saving..." : "Save All Settings"}
          </button>
        </div>
      </form>
    </div>
  );
};
