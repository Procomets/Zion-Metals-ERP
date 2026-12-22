import { useEffect, useState } from 'react';
import {
  Building2,
  Landmark,
  Percent,
  FileText,
  RotateCcw,
  Save,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { TaxIssueSettings } from '../types/generalSettings.types';
import {
  DEFAULT_TAX_ISSUE_SETTINGS,
  subscribeTaxIssueSettings,
  saveTaxIssueSettings,
} from '../services/generalSettings.service';

interface TaxIssueSettingsFormProps {
  canEdit: boolean;
}

const inputCls =
  'w-full h-10 px-3.5 text-[13px] font-medium text-slate-900 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:border-slate-900 transition-colors disabled:bg-slate-50 disabled:text-slate-500';

const textareaCls =
  'w-full px-3.5 py-2.5 text-[13px] font-medium text-slate-900 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:border-slate-900 transition-colors disabled:bg-slate-50 disabled:text-slate-500 resize-y';

const labelCls =
  'block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5';

export const TaxIssueSettingsForm = ({ canEdit }: TaxIssueSettingsFormProps) => {
  const [savedData, setSavedData] = useState<TaxIssueSettings>(DEFAULT_TAX_ISSUE_SETTINGS);
  const [form, setForm] = useState<TaxIssueSettings>(DEFAULT_TAX_ISSUE_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const unsub = subscribeTaxIssueSettings((data) => {
      setSavedData(data);
      setForm(data);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const setField = <K extends keyof TaxIssueSettings>(key: K, value: TaxIssueSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setForm(savedData);
    setToast({ type: 'success', message: 'Reverted unsaved changes.' });
  };

  const handleSave = async () => {
    if (!form.companyName.trim()) {
      setToast({ type: 'error', message: 'Company Name is required.' });
      return;
    }
    if (!form.gstin.trim()) {
      setToast({ type: 'error', message: 'GSTIN is required.' });
      return;
    }
    if (!form.bankName.trim() || !form.accountHolderName.trim() || !form.accountNumber.trim() || !form.ifscCode.trim()) {
      setToast({ type: 'error', message: 'Please fill all required Remittance Bank Details.' });
      return;
    }

    setSaving(true);
    try {
      await saveTaxIssueSettings({
        ...form,
        companyName: form.companyName.trim(),
        gstin: form.gstin.trim().toUpperCase(),
        pan: form.pan.trim().toUpperCase(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
        cgstRate: Number(form.cgstRate) || 0,
        sgstRate: Number(form.sgstRate) || 0,
        igstRate: Number(form.igstRate) || 0,
      });
      setToast({ type: 'success', message: 'Tax & Issue Settings saved successfully.' });
    } catch (err) {
      console.error(err);
      setToast({ type: 'error', message: 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const actionButtons = (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={handleReset}
        disabled={saving}
        className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
      >
        <RotateCcw size={13} />
        Reset
      </button>
      {canEdit && (
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Save size={13} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-slate-900">Tax &amp; Issue Settings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Issuer business profile, GST credentials, remittance bank details, and default GST tax rates
          </p>
        </div>
        {actionButtons}
      </div>

      {/* Section 1: Issuer Business Profile */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Building2 size={17} />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Issuer Business Profile
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Legal company identity printed on all customer tax invoices and delivery documentation
              </p>
            </div>
          </div>
          <span className="text-[11px] text-slate-400 font-medium">Required fields marked with *</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              Company Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setField('companyName', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. ZION METALS"
              className={`${inputCls} font-semibold`}
            />
          </div>
          <div>
            <label className={labelCls}>
              GSTIN <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setField('gstin', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 33AMMPK2032Q1ZU"
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Registered Address Line 1</label>
          <input
            type="text"
            value={form.addressLine1}
            onChange={(e) => setField('addressLine1', e.target.value)}
            disabled={!canEdit}
            placeholder="Plot / Door No., Industrial Estate"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Address Line 2 / Area</label>
            <input
              type="text"
              value={form.addressLine2}
              onChange={(e) => setField('addressLine2', e.target.value)}
              disabled={!canEdit}
              placeholder="Area / Locality"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>City &amp; State</label>
            <input
              type="text"
              value={form.cityState}
              onChange={(e) => setField('cityState', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. CHENNAI, Tamil Nadu"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>GST State Code</label>
            <input
              type="text"
              value={form.gstStateCode}
              onChange={(e) => setField('gstStateCode', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 33"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>PIN Code</label>
            <input
              type="text"
              value={form.pinCode}
              onChange={(e) => setField('pinCode', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 600044"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>PAN (Permanent Account Number)</label>
            <input
              type="text"
              value={form.pan}
              onChange={(e) => setField('pan', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. AMMPK2032Q"
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          <div>
            <label className={labelCls}>Default HSN / SAC Code</label>
            <input
              type="text"
              value={form.defaultHsnSac}
              onChange={(e) => setField('defaultHsnSac', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 7601"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Official Phone</label>
            <input
              type="text"
              value={form.officialPhone}
              onChange={(e) => setField('officialPhone', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 044-24781234"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Contact No. for DC Generation (Cell)</label>
            <input
              type="text"
              value={form.contactNoDc}
              onChange={(e) => setField('contactNoDc', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 98765 43210"
              className={inputCls}
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Printed on Delivery Challan header (Cell : ...)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Billing Email</label>
            <input
              type="email"
              value={form.billingEmail}
              onChange={(e) => setField('billingEmail', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. billing@zionmetals.com"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Tagline / Business Description</label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setField('tagline', e.target.value)}
            disabled={!canEdit}
            placeholder="e.g. Aluminium Alloy Manufacturing & Ingot Casting"
            className={inputCls}
          />
        </div>
      </div>

      {/* Section 2: Remittance Bank Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Landmark size={17} />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Remittance Bank Details
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Designated bank account printed on customer invoices for RTGS/NEFT/IMPS transfers
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              Bank Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => setField('bankName', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. STATE BANK OF INDIA"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>
              Account Holder Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.accountHolderName}
              onChange={(e) => setField('accountHolderName', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. ZION METALS"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              Account Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.accountNumber}
              onChange={(e) => setField('accountNumber', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. 30407742234"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>
              IFSC Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.ifscCode}
              onChange={(e) => setField('ifscCode', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. SBIN0012931"
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Bank Branch</label>
            <input
              type="text"
              value={form.bankBranch}
              onChange={(e) => setField('bankBranch', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. SIDCO Industrial Estate, Chennai"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>UPI ID (Optional)</label>
            <input
              type="text"
              value={form.upiId}
              onChange={(e) => setField('upiId', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. zionmetals@sbi"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
      </div>

      {/* Section 3: Default GST Tax Rates */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Percent size={17} />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Default GST Tax Rates
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Standard tax percentage rates auto-applied during invoice draft calculation
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40">
            <label className={labelCls}>CGST Rate (%) (Intra-State)</label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.cgstRate}
                onChange={(e) => setField('cgstRate', parseFloat(e.target.value) || 0)}
                disabled={!canEdit}
                className={`${inputCls} pr-8 font-semibold`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                %
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Applies to customers in same State (Code {form.gstStateCode || '33'})
            </p>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40">
            <label className={labelCls}>SGST Rate (%) (Intra-State)</label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.sgstRate}
                onChange={(e) => setField('sgstRate', parseFloat(e.target.value) || 0)}
                disabled={!canEdit}
                className={`${inputCls} pr-8 font-semibold`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                %
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Applies to customers in same State (Code {form.gstStateCode || '33'})
            </p>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40">
            <label className={labelCls}>IGST Rate (%) (Inter-State)</label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.igstRate}
                onChange={(e) => setField('igstRate', parseFloat(e.target.value) || 0)}
                disabled={!canEdit}
                className={`${inputCls} pr-8 font-semibold`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                %
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Applies to customers outside home state
            </p>
          </div>
        </div>
      </div>

      {/* Section 4: Invoice Declaration & Authorised Signatory */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <FileText size={17} />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Invoice Declaration &amp; Authorised Signatory
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Legal declarations and signatory details printed on PDF invoices
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Authorised Signatory Name</label>
            <input
              type="text"
              value={form.signatoryName}
              onChange={(e) => setField('signatoryName', e.target.value)}
              disabled={!canEdit}
              placeholder="Authorised Signatory"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Signatory Designation</label>
            <input
              type="text"
              value={form.signatoryDesignation}
              onChange={(e) => setField('signatoryDesignation', e.target.value)}
              disabled={!canEdit}
              placeholder="Authorised Signatory"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Legal Declaration</label>
          <textarea
            rows={2}
            value={form.legalDeclaration}
            onChange={(e) => setField('legalDeclaration', e.target.value)}
            disabled={!canEdit}
            className={textareaCls}
          />
        </div>

        <div>
          <label className={labelCls}>Terms &amp; Conditions (One per line)</label>
          <textarea
            rows={3}
            value={form.termsAndConditions}
            onChange={(e) => setField('termsAndConditions', e.target.value)}
            disabled={!canEdit}
            className={textareaCls}
          />
        </div>
      </div>

      {/* Bottom Save Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
          <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
          <span>Settings are securely saved and applied to all generated invoices</span>
        </div>
        {actionButtons}
      </div>
    </div>
  );
};
