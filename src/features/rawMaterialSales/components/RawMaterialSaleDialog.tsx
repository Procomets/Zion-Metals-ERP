import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
} from '@mui/material';
import { Plus, Trash2, X, Save } from 'lucide-react';
import type { MaterialMaster } from '../../masterController/types/materialMaster.types';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import {
  getEmptyRawMaterialSaleForm,
  type RawMaterialSaleEntry,
  type RawMaterialSaleFormData,
} from '../types/rawMaterialSales.types';
import {
  computeRawMaterialSaleTotals,
  generateNextRawInvoiceOrDcNo,
} from '../services/rawMaterialSales.service';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (form: RawMaterialSaleFormData) => Promise<void>;
  editSale: RawMaterialSaleEntry | null;
  existingSales: RawMaterialSaleEntry[];
  materials: MaterialMaster[];
  stockMap: Record<string, number>;
  customers: VendorMaster[];
  taxSettings: TaxIssueSettings;
  canEdit: boolean;
}

const inputCls =
  'w-full h-9 px-3 rounded-[8px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-500';

const formatVendorAddress = (v?: VendorMaster): string => {
  if (!v?.companyAddress) return '';
  const a = v.companyAddress;
  return [a.addressLine1, a.addressLine2, a.city, a.district, a.state, a.pinCode]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(', ');
};

export const RawMaterialSaleDialog = ({
  open,
  onClose,
  onSave,
  editSale,
  existingSales,
  materials,
  stockMap,
  customers,
  taxSettings,
  canEdit,
}: Props) => {
  const [form, setForm] = useState<RawMaterialSaleFormData>(getEmptyRawMaterialSaleForm());
  const [selectedMatId, setSelectedMatId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const getAvailableQty = (m: MaterialMaster): number => {
    const val =
      stockMap[m.id] ??
      stockMap[m.materialId] ??
      stockMap[(m.materialCode || '').toUpperCase()] ??
      m.currentAvailableQty ??
      0;
    return Number(val) || 0;
  };

  // ONLY show active materials with available warehouse quantity > 0
  const sellableMaterials = useMemo(() => {
    const addedCodes = new Set(form.items.map((i) => i.materialCode.toUpperCase()));
    return materials.filter(
      (m) =>
        m.status === 'Active' &&
        getAvailableQty(m) > 0 &&
        !addedCodes.has((m.materialCode || '').toUpperCase())
    );
  }, [materials, stockMap, form.items]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSelectedMatId('');
    if (editSale) {
      setForm({
        saleDate: editSale.saleDate,
        invoiceNo: editSale.invoiceNo,
        dcNo: editSale.dcNo,
        customerId: editSale.customerId,
        customerName: editSale.customerName,
        buyer: editSale.buyer,
        consignee: editSale.consignee,
        items: (editSale.items || []).map((it) => {
          const mat = materials.find(
            (m) => m.id === it.materialDocId || m.materialCode === it.materialCode
          );
          const liveAvail = mat ? getAvailableQty(mat) : it.availableQtyAtSale;
          return {
            materialDocId: it.materialDocId,
            materialId: it.materialId,
            materialCode: it.materialCode,
            materialName: it.materialName,
            hsnSacCode: it.hsnSacCode || mat?.hsnSacCode || taxSettings.defaultHsnSac || '76020010',
            unit: it.unit || mat?.unit || 'Kg',
            // While editing, effective max = live warehouse stock + previously sold qty on this record
            availableQty: liveAvail + (Number(it.quantity) || 0),
            quantity: it.quantity,
            sellingPricePerUnit: it.sellingPricePerUnit,
          };
        }),
        isInterstate: editSale.isInterstate,
        cgstRate: editSale.cgstRate,
        sgstRate: editSale.sgstRate,
        igstRate: editSale.igstRate,
        vehicleNumber: editSale.vehicleNumber || '',
        driverName: editSale.driverName || '',
        dispatchedThrough: editSale.dispatchedThrough || 'BY ROAD',
        destination: editSale.destination || '',
        modeOfPayment: editSale.modeOfPayment || 'IMMEDIATE',
        remarks: editSale.remarks || '',
        irn: editSale.irn || '',
        ackNo: editSale.ackNo || '',
        ackDate: editSale.ackDate || '',
        ewbNo: editSale.ewbNo || '',
        approxDistanceKm: editSale.approxDistanceKm || '',
      });
    } else {
      const empty = getEmptyRawMaterialSaleForm();
      empty.invoiceNo = generateNextRawInvoiceOrDcNo(existingSales, 'invoiceNo', 'ZM/RM');
      empty.dcNo = generateNextRawInvoiceOrDcNo(existingSales, 'dcNo', 'DC/RM');
      empty.cgstRate = Number(taxSettings.cgstRate) || 9;
      empty.sgstRate = Number(taxSettings.sgstRate) || 9;
      empty.igstRate = Number(taxSettings.igstRate) || 18;
      setForm(empty);
    }
  }, [open, editSale]);

  const handleSelectCustomer = (customerId: string) => {
    const v = customers.find((c) => c.id === customerId);
    if (!v) return;
    const sellerCode = (taxSettings.gstStateCode || '33').trim();
    const buyerCode = (
      v.companyAddress?.stateCode ||
      (v.gstNumber ? v.gstNumber.slice(0, 2) : '') ||
      sellerCode
    ).trim();
    const isInterstate = Boolean(buyerCode && sellerCode && buyerCode !== sellerCode);
    const party = {
      name: (v.legalCompanyName || v.vendorName || '').toUpperCase(),
      address: formatVendorAddress(v).toUpperCase(),
      gstin: (v.gstNumber || '').toUpperCase(),
      stateName: v.companyAddress?.state || (isInterstate ? '' : 'Tamil Nadu'),
      stateCode: buyerCode,
    };
    setForm((p) => ({
      ...p,
      customerId: v.id,
      customerName: v.vendorName,
      buyer: { ...party },
      consignee: { ...party },
      destination: (v.companyAddress?.city || '').toUpperCase(),
      isInterstate,
    }));
  };

  const handleAddMaterial = (matDocId: string) => {
    const mat = materials.find((m) => m.id === matDocId);
    if (!mat) return;
    const avail = getAvailableQty(mat);
    if (avail <= 0) {
      setError(`${mat.materialName} has 0 available quantity in Warehouse and cannot be sold.`);
      return;
    }
    setError(null);
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          materialDocId: mat.id,
          materialId: mat.materialId,
          materialCode: mat.materialCode,
          materialName: mat.materialName,
          hsnSacCode: (mat.hsnSacCode || taxSettings.defaultHsnSac || '76020010').trim(),
          unit: mat.unit || 'Kg',
          availableQty: avail,
          quantity: '',
          sellingPricePerUnit: '',
        },
      ],
    }));
    setSelectedMatId('');
  };

  const updateItem = (
    idx: number,
    field: 'quantity' | 'sellingPricePerUnit' | 'hsnSacCode',
    val: string
  ) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[idx] = {
        ...items[idx],
        [field]: field === 'hsnSacCode' ? val.toUpperCase() : val === '' ? '' : Number(val),
      };
      return { ...prev, items };
    });
  };

  const removeItem = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const totals = useMemo(() => computeRawMaterialSaleTotals(form), [form]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.customerId) return setError('Please select a Customer / Buyer.');
    if (!form.saleDate) return setError('Sale Date is required.');
    if (form.items.length === 0) return setError('Add at least one available raw material.');

    for (const item of form.items) {
      const qty = Number(item.quantity);
      const rate = Number(item.sellingPricePerUnit);
      if (!qty || qty <= 0) {
        return setError(`Enter a valid quantity (> 0) for ${item.materialName}.`);
      }
      if (qty > item.availableQty) {
        return setError(
          `Quantity for ${item.materialName} (${qty} ${item.unit}) exceeds available Warehouse stock (${item.availableQty} ${item.unit}).`
        );
      }
      if (!rate || rate <= 0) {
        return setError(`Enter Selling Price per unit (> 0) for ${item.materialName}.`);
      }
    }

    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save raw material sale.');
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
            {editSale ? `Edit Raw Material Sale — ${editSale.saleNumber}` : 'New Raw Material Sale'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Fetches live Warehouse stock, Material Master HSN/SAC &amp; unit details, and Vendor GST info.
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
          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }}>
              {error}
            </Alert>
          )}

          <div className="flex flex-col gap-4">
            {/* Section 1: Customer & Document Details */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
                1. Buyer &amp; Invoice Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className={labelCls}>
                    Customer (Vendor Master) <span className="text-rose-500">*</span>
                  </span>
                  <select
                    disabled={!canEdit}
                    value={form.customerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className={inputCls}
                    required
                  >
                    <option value="">Select Customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.vendorCode} — {c.vendorName} {c.gstNumber ? `(${c.gstNumber})` : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className={labelCls}>
                    Sale Date <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    disabled={!canEdit}
                    value={form.saleDate}
                    onChange={(e) => setForm((p) => ({ ...p, saleDate: e.target.value }))}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Invoice No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.invoiceNo}
                    onChange={(e) => setForm((p) => ({ ...p, invoiceNo: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className={labelCls}>DC No.</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.dcNo}
                    onChange={(e) => setForm((p) => ({ ...p, dcNo: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Tax Mode</span>
                  <select
                    disabled={!canEdit}
                    value={form.isInterstate ? 'IGST' : 'CGST_SGST'}
                    onChange={(e) => setForm((p) => ({ ...p, isInterstate: e.target.value === 'IGST' }))}
                    className={inputCls}
                  >
                    <option value="CGST_SGST">CGST ({form.cgstRate}%) + SGST ({form.sgstRate}%)</option>
                    <option value="IGST">IGST ({form.igstRate}%)</option>
                  </select>
                </label>
              </div>
            </section>

            {/* Section 2: Raw Materials (Strictly Available Stock > 0) */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-3.5 border-b border-slate-100">
                <div>
                  <h3 className="text-[13.5px] font-bold text-slate-900">
                    2. Raw Materials to Sell (Live Warehouse Stock)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Only materials with available Warehouse stock &gt; 0 can be selected. HSN/SAC is fetched from Material Master.
                  </p>
                </div>
              </div>

              {canEdit && (
                <div className="flex items-center gap-2 mb-3.5">
                  <select
                    value={selectedMatId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedMatId(id);
                      if (id) handleAddMaterial(id);
                    }}
                    className={`${inputCls} flex-1`}
                  >
                    <option value="">
                      {sellableMaterials.length === 0
                        ? 'No more in-stock raw materials available'
                        : '+ Add Raw Material from Warehouse Stock...'}
                    </option>
                    {sellableMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.materialCode} — {m.materialName} (Avail: {getAvailableQty(m).toLocaleString('en-IN')} {m.unit || 'Kg'} | HSN: {m.hsnSacCode || taxSettings.defaultHsnSac || '—'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.items.length === 0 ? (
                <div className="py-6 text-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                  Select an available raw material above to begin.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {form.items.map((item, idx) => {
                    const qtyNum = Number(item.quantity);
                    const exceeds = item.quantity !== '' && qtyNum > item.availableQty;
                    const rowAmt = (Number(item.quantity) || 0) * (Number(item.sellingPricePerUnit) || 0);
                    return (
                      <div
                        key={item.materialDocId}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                      >
                        <div className="sm:col-span-3">
                          <div className="text-xs font-bold text-slate-900">
                            {item.materialCode} — {item.materialName}
                          </div>
                          <div className="text-[11px] font-medium text-emerald-700">
                            Avail: {item.availableQty.toLocaleString('en-IN')} {item.unit}
                          </div>
                        </div>

                        <label className="flex flex-col gap-1 sm:col-span-2">
                          <span className={labelCls}>HSN / SAC</span>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={item.hsnSacCode}
                            onChange={(e) => updateItem(idx, 'hsnSacCode', e.target.value)}
                            className={`${inputCls} font-mono text-xs`}
                          />
                        </label>

                        <label className="flex flex-col gap-1 sm:col-span-3">
                          <span className={labelCls}>Sell Qty ({item.unit}) *</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0.01}
                            max={item.availableQty}
                            disabled={!canEdit}
                            placeholder={`Max ${item.availableQty}`}
                            value={item.quantity}
                            onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                            className={`${inputCls} ${exceeds ? 'border-rose-500 text-rose-700' : ''}`}
                          />
                          {exceeds && (
                            <span className="text-[10px] font-semibold text-rose-600">
                              Exceeds stock ({item.availableQty} {item.unit})
                            </span>
                          )}
                        </label>

                        <label className="flex flex-col gap-1 sm:col-span-2">
                          <span className={labelCls}>Price / {item.unit} *</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0.01}
                            disabled={!canEdit}
                            placeholder="Rs."
                            value={item.sellingPricePerUnit}
                            onChange={(e) => updateItem(idx, 'sellingPricePerUnit', e.target.value)}
                            className={inputCls}
                          />
                        </label>

                        <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                          <div className="text-right">
                            <div className="text-[10px] text-slate-500 uppercase font-bold">Amount</div>
                            <div className="font-mono text-xs font-bold text-slate-900">
                              ₹{rowAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </div>
                          </div>
                          {canEdit && (
                            <IconButton size="small" onClick={() => removeItem(idx)} sx={{ color: '#EF4444' }}>
                              <Trash2 size={14} />
                            </IconButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Totals Strip */}
              <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap gap-4 text-slate-600">
                  <span>Qty: <strong>{totals.totalQuantity} Kg</strong></span>
                  <span>Taxable: <strong>₹{totals.taxableValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                  {form.isInterstate ? (
                    <span>IGST ({form.igstRate}%): <strong>₹{totals.igstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                  ) : (
                    <span>CGST+SGST: <strong>₹{(totals.cgstAmount + totals.sgstAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                  )}
                </div>
                <div className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-sm">
                  Total: ₹{totals.totalAmount.toLocaleString('en-IN')}
                </div>
              </div>
            </section>

            {/* Section 3: Transport Details */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
                3. Transport &amp; Dispatch Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Vehicle Number</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. TN18CX1446"
                    value={form.vehicleNumber}
                    onChange={(e) => setForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))}
                    className={`${inputCls} font-mono uppercase`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Driver Name</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.driverName}
                    onChange={(e) => setForm((p) => ({ ...p, driverName: e.target.value }))}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelCls}>Destination</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.destination}
                    onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value }))}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>
          </div>
        </DialogContent>

        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5">
          <Button
            onClick={onClose}
            variant="outlined"
            disabled={saving}
            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600, color: '#0F172A', borderColor: '#CBD5E1' }}
          >
            Cancel
          </Button>
          {canEdit && (
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <Save size={15} />}
              sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 700, bgcolor: '#0B0F17', '&:hover': { bgcolor: '#1E293B' } }}
            >
              {saving ? 'Saving...' : editSale ? 'Update Sale' : 'Record Sale & Deduct Stock'}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
};
void Plus;
