import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  Alert,
  CircularProgress,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import { X, Save, FileCheck2, QrCode, Truck } from 'lucide-react';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import type { DispatchBillingFormData, GstApiConfig } from '../types/invoiceDc.types';
import {
  recalculateBillingTotals,
  callGstApiGateway,
} from '../services/invoiceDc.service';
import {
  downloadDeliveryNotePdf,
  downloadEInvoicePdf,
  downloadEWayBillPdf,
  downloadNormalInvoicePdf,
} from '../utils/invoiceDcPdf';

interface Props {
  open: boolean;
  onClose: () => void;
  initialForm: DispatchBillingFormData | null;
  taxSettings: TaxIssueSettings;
  gstConfig: GstApiConfig;
  canEdit: boolean;
  onSave: (form: DispatchBillingFormData) => Promise<void>;
}

const inputCls =
  'w-full h-9 px-3 rounded-[8px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-500';

export const BillingEditDialog = ({
  open,
  onClose,
  initialForm,
  taxSettings,
  gstConfig,
  canEdit,
  onSave,
}: Props) => {
  const [form, setForm] = useState<DispatchBillingFormData | null>(initialForm);
  const [saving, setSaving] = useState(false);
  const [apiLoading, setApiLoading] = useState<'EINVOICE' | 'EWAYBILL' | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (open && initialForm) {
      setForm(recalculateBillingTotals(initialForm));
      setNotice(null);
    }
  }, [open, initialForm]);

  if (!form) return null;

  const updateField = <K extends keyof DispatchBillingFormData>(
    key: K,
    val: DispatchBillingFormData[K],
    recalc = false
  ) => {
    setForm((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, [key]: val };
      return recalc ? recalculateBillingTotals(updated) : updated;
    });
  };

  const updateParty = (
    partyKey: 'buyer' | 'consignee',
    field: 'name' | 'address' | 'gstin' | 'stateName' | 'stateCode',
    val: string
  ) => {
    setForm((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        [partyKey]: { ...prev[partyKey], [field]: val },
      };
      if (partyKey === 'buyer' && field === 'stateCode') {
        const sellerState = (taxSettings.gstStateCode || '33').trim();
        updated.isInterstate = Boolean(val.trim() && sellerState && val.trim() !== sellerState);
        return recalculateBillingTotals(updated);
      }
      return updated;
    });
  };

  const handleTriggerGstApi = async (mode: 'EINVOICE' | 'EWAYBILL') => {
    if (!form) return;
    setNotice(null);
    setApiLoading(mode);
    try {
      const res = await callGstApiGateway(mode, form, taxSettings, gstConfig);
      if (!res.ok) {
        setNotice({ type: 'info', text: res.message });
        return;
      }
      setForm((prev) =>
        prev
          ? {
              ...prev,
              irn: res.irn || prev.irn,
              ackNo: res.ackNo || prev.ackNo,
              ackDate: res.ackDate || prev.ackDate,
              signedQRCode: res.signedQRCode || prev.signedQRCode,
              eInvoiceStatus: res.irn ? 'Generated' : prev.eInvoiceStatus,
              ewbNo: res.ewbNo || prev.ewbNo,
              ewbGeneratedDate: res.ewbGeneratedDate || prev.ewbGeneratedDate,
              ewbValidUpto: res.ewbValidUpto || prev.ewbValidUpto,
              ewayBillStatus: res.ewbNo ? 'Generated' : prev.ewayBillStatus,
            }
          : prev
      );
      setNotice({ type: 'success', text: res.message });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to connect to GST API.' });
    } finally {
      setApiLoading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setNotice(null);
    setSaving(true);
    try {
      const finalDoc = recalculateBillingTotals({
        ...form,
        eInvoiceStatus: form.irn.trim() ? 'Generated' : form.eInvoiceStatus,
        ewayBillStatus: form.ewbNo.trim() ? 'Generated' : form.ewayBillStatus,
      });
      await onSave(finalDoc);
      onClose();
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to save billing document.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: '16px', bgcolor: '#F8FAFC', overflow: 'hidden', maxHeight: '92vh' },
        },
      }}
    >
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">
            Invoice, e-Invoice, e-Way Bill &amp; DC — {form.dispatchNumber}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Auto-fetched from Dispatch, Vendor Master, Alloy Master, Cost Ledger &amp; General Settings.
          </p>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={saving}
          sx={{ border: '1px solid #E2E8F0', color: '#64748B', width: 32, height: 32 }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden flex-1">
        <DialogContent sx={{ p: { xs: 2, md: 3 }, overflowY: 'auto' }}>
          {notice && (
            <Alert severity={notice.type} sx={{ mb: 2.5 }}>
              {notice.text}
            </Alert>
          )}

          <div className="flex flex-col gap-4">
            {/* Section 1: Document Numbers & Logistics */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
                1. Document Numbers &amp; Dispatch Logistics
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Invoice No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.invoiceNo}
                    onChange={(e) => updateField('invoiceNo', e.target.value)}
                    className={`${inputCls} font-mono font-semibold`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Invoice Date</span>
                  <input
                    type="date"
                    disabled={!canEdit}
                    value={form.invoiceDate}
                    onChange={(e) => updateField('invoiceDate', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Delivery Note (DC) No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.dcNo}
                    onChange={(e) => updateField('dcNo', e.target.value)}
                    className={`${inputCls} font-mono font-semibold`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>DC Date</span>
                  <input
                    type="date"
                    disabled={!canEdit}
                    value={form.dcDate}
                    onChange={(e) => updateField('dcDate', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Motor Vehicle No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.vehicleNumber}
                    onChange={(e) => updateField('vehicleNumber', e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono uppercase`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Dispatched Through</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.dispatchedThrough}
                    onChange={(e) => updateField('dispatchedThrough', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Buyer's Order No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="Optional PO ref"
                    value={form.buyersOrderNo}
                    onChange={(e) => updateField('buyersOrderNo', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Destination</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.destination}
                    onChange={(e) => updateField('destination', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Mode / Terms of Payment</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.modeOfPayment}
                    onChange={(e) => updateField('modeOfPayment', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-3">
                  <span className={labelCls}>Delivery Note Terms of Delivery</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.dcTerms}
                    onChange={(e) => updateField('dcTerms', e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>

            {/* Section 2: Buyer & Consignee */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
                2. Buyer (Bill To) &amp; Consignee (Ship To)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['buyer', 'consignee'] as const).map((partyKey) => {
                  const p = form[partyKey];
                  return (
                    <div key={partyKey} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex flex-col gap-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        {partyKey === 'buyer' ? 'Buyer (Bill To)' : 'Consignee (Ship To)'}
                      </div>
                      <input
                        type="text"
                        disabled={!canEdit}
                        placeholder="Company Name"
                        value={p.name}
                        onChange={(e) => updateParty(partyKey, 'name', e.target.value)}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        placeholder="Full Address"
                        value={p.address}
                        onChange={(e) => updateParty(partyKey, 'address', e.target.value)}
                        className={inputCls}
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="GSTIN"
                          value={p.gstin}
                          onChange={(e) => updateParty(partyKey, 'gstin', e.target.value.toUpperCase())}
                          className={`${inputCls} col-span-1 font-mono uppercase text-xs`}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="State Name"
                          value={p.stateName}
                          onChange={(e) => updateParty(partyKey, 'stateName', e.target.value)}
                          className={inputCls}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          placeholder="Code (33)"
                          value={p.stateCode}
                          onChange={(e) => updateParty(partyKey, 'stateCode', e.target.value)}
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Goods, HSN/SAC & GST Tax */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between pb-2.5 mb-3.5 border-b border-slate-100">
                <h3 className="text-[13.5px] font-bold text-slate-900">
                  3. Goods, HSN/SAC &amp; Tax Summary
                </h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {form.isInterstate ? `Inter-State IGST (${form.igstRate}%)` : `Intra-State CGST (${form.cgstRate}%) + SGST (${form.sgstRate}%)`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className={labelCls}>Description of Goods</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>HSN / SAC</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.hsnSac}
                    onChange={(e) => updateField('hsnSac', e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Tax Type</span>
                  <select
                    disabled={!canEdit}
                    value={form.isInterstate ? 'IGST' : 'CGST_SGST'}
                    onChange={(e) => updateField('isInterstate', e.target.value === 'IGST', true)}
                    className={inputCls}
                  >
                    <option value="CGST_SGST">CGST + SGST (Same State)</option>
                    <option value="IGST">IGST (Inter-State)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Quantity (KGS)</span>
                  <input
                    type="number"
                    step="0.001"
                    disabled={!canEdit}
                    value={form.quantityKg}
                    onChange={(e) => updateField('quantityKg', parseFloat(e.target.value) || 0, true)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Rate / Kg (Rs.)</span>
                  <input
                    type="number"
                    step="0.01"
                    disabled={!canEdit}
                    value={form.ratePerKg}
                    onChange={(e) => updateField('ratePerKg', parseFloat(e.target.value) || 0, true)}
                    className={`${inputCls} font-semibold`}
                  />
                </label>
                {form.isInterstate ? (
                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>IGST %</span>
                    <input
                      type="number"
                      step="0.1"
                      disabled={!canEdit}
                      value={form.igstRate}
                      onChange={(e) => updateField('igstRate', parseFloat(e.target.value) || 0, true)}
                      className={inputCls}
                    />
                  </label>
                ) : (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className={labelCls}>CGST %</span>
                      <input
                        type="number"
                        step="0.1"
                        disabled={!canEdit}
                        value={form.cgstRate}
                        onChange={(e) => updateField('cgstRate', parseFloat(e.target.value) || 0, true)}
                        className={inputCls}
                      />
                    </label>
                  </>
                )}
                <div className="rounded-lg bg-slate-900 text-white px-3.5 py-2 flex flex-col justify-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-300">Grand Total</span>
                  <span className="text-[15px] font-bold">
                    ₹{form.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>Taxable: <strong>₹{form.taxableValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                {form.isInterstate ? (
                  <span>IGST: <strong>₹{form.igstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                ) : (
                  <>
                    <span>CGST: <strong>₹{form.cgstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                    <span>SGST: <strong>₹{form.sgstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                  </>
                )}
                <span>Round Off: <strong>{form.roundOff}</strong></span>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={form.dcShowRate}
                      disabled={!canEdit}
                      onChange={(e) => updateField('dcShowRate', e.target.checked)}
                    />
                  }
                  label={<span className="text-xs text-slate-700">Show Rate &amp; Amount on Delivery Note (DC)</span>}
                />
              </div>
            </section>

            {/* Section 4: e-Invoice (IRP) & e-Way Bill Details */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-3.5 border-b border-slate-100">
                <h3 className="text-[13.5px] font-bold text-slate-900">
                  4. e-Invoice (IRP) &amp; e-Way Bill Details (GST Portal Ready)
                </h3>
                <div className="flex items-center gap-2">
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={apiLoading !== null}
                    startIcon={apiLoading === 'EINVOICE' ? <CircularProgress size={13} /> : <QrCode size={14} />}
                    onClick={() => handleTriggerGstApi('EINVOICE')}
                    sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem', borderColor: '#CBD5E1', color: '#0F172A' }}
                  >
                    Generate IRN via API
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={apiLoading !== null}
                    startIcon={apiLoading === 'EWAYBILL' ? <CircularProgress size={13} /> : <Truck size={14} />}
                    onClick={() => handleTriggerGstApi('EWAYBILL')}
                    sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.75rem', borderColor: '#CBD5E1', color: '#0F172A' }}
                  >
                    Generate EWB via API
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className={labelCls}>IRN (64-Char Hash)</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="Auto-filled by GST IRP API or enter manually"
                    value={form.irn}
                    onChange={(e) => updateField('irn', e.target.value)}
                    className={`${inputCls} font-mono text-xs`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Ack No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 152628315101850"
                    value={form.ackNo}
                    onChange={(e) => updateField('ackNo', e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Ack Date</span>
                  <input
                    type="date"
                    disabled={!canEdit}
                    value={form.ackDate}
                    onChange={(e) => updateField('ackDate', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>e-Way Bill No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 542125579686"
                    value={form.ewbNo}
                    onChange={(e) => updateField('ewbNo', e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Approx Distance (KM)</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 409"
                    value={form.approxDistanceKm}
                    onChange={(e) => updateField('approxDistanceKm', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>EWB Generated Date</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 19-Dec-26 7:24 PM"
                    value={form.ewbGeneratedDate}
                    onChange={(e) => updateField('ewbGeneratedDate', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>EWB Valid Upto</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 22-Dec-26 11:59 PM"
                    value={form.ewbValidUpto}
                    onChange={(e) => updateField('ewbValidUpto', e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Transporter ID / Name</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="Optional"
                    value={form.transporterName}
                    onChange={(e) => updateField('transporterName', e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>
          </div>
        </DialogContent>

        {/* Footer with Quick PDF Exports + Save */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              variant="outlined"
              onClick={() => downloadNormalInvoicePdf(form, taxSettings)}
              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.76rem', borderColor: '#DC2626', color: '#DC2626' }}
            >
              Normal Invoice PDF
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => downloadEInvoicePdf(form, taxSettings)}
              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.76rem', borderColor: '#DC2626', color: '#DC2626' }}
            >
              e-Invoice PDF
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => downloadEWayBillPdf(form, taxSettings)}
              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.76rem', borderColor: '#DC2626', color: '#DC2626' }}
            >
              e-Way Bill PDF
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => downloadDeliveryNotePdf(form, taxSettings)}
              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.76rem', borderColor: '#15803D', color: '#15803D' }}
            >
              DC PDF
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={onClose}
              variant="outlined"
              disabled={saving}
              sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600, color: '#0F172A', borderColor: '#CBD5E1' }}
            >
              Close
            </Button>
            {canEdit && (
              <Button
                type="submit"
                variant="contained"
                disabled={saving}
                startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <Save size={15} />}
                sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 700, bgcolor: '#0B0F17', '&:hover': { bgcolor: '#1E293B' } }}
              >
                {saving ? 'Saving...' : 'Save Record'}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
};
void FileCheck2;
