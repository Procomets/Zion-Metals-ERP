import React, { useState, useEffect, useMemo } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogContent,
  FormControlLabel,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import {
  Plus,
  Trash2,
  FileDown,
  Eye,
  Save,
  X,
} from 'lucide-react';
import type {
  PurchaseOrder,
  PurchaseOrderCategory,
  PurchaseOrderFormData,
  PurchaseOrderItem,
} from '../types/purchaseOrder.types';
import { getEmptyPurchaseOrderForm } from '../types/purchaseOrder.types';
import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import { calculatePurchaseOrderTotals } from '../services/purchaseOrder.service';

interface Props {
  open: boolean;
  onClose: () => void;
  initialData?: PurchaseOrder | null;
  poCategory?: PurchaseOrderCategory;
  onSave: (formData: PurchaseOrderFormData, andGeneratePdf: boolean) => Promise<void>;
  nextPoNumberSuggestion: string;
  isSaving: boolean;
  onPreview: (draftPo: PurchaseOrder) => void;
}

const inputCls =
  'w-full h-9 px-3 rounded-[8px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-500';

export const PurchaseOrderForm: React.FC<Props> = ({
  open,
  onClose,
  initialData,
  poCategory = 'OUR_PO',
  onSave,
  nextPoNumberSuggestion,
  isSaving,
  onPreview,
}) => {
  const [formData, setFormData] = useState<PurchaseOrderFormData>(getEmptyPurchaseOrderForm());
  const [vendors, setVendors] = useState<VendorMaster[]>([]);
  const [selectedVendor, setSelectedVendor] = useState<VendorMaster | null>(null);
  const [loadingVendors, setLoadingVendors] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>('');

  // Load vendors from Vendor Master
  useEffect(() => {
    let isMounted = true;
    const loadVendors = async () => {
      try {
        setLoadingVendors(true);
        const list = await fetchVendors();
        if (isMounted) setVendors(list);
      } catch (err) {
        console.error('Error fetching vendors for PO form', err);
      } finally {
        if (isMounted) setLoadingVendors(false);
      }
    };
    loadVendors();
    return () => {
      isMounted = false;
    };
  }, []);

  // Reset / hydrate whenever modal opens or initialData changes
  useEffect(() => {
    if (!open) return;
    setFormError('');
    if (initialData) {
      setFormData({
        poCategory: initialData.poCategory || poCategory,
        poNumber: initialData.poNumber,
        customerPoRef: initialData.customerPoRef || '',
        date: initialData.date,
        vendorId: initialData.vendorId,
        vendorName: initialData.vendorName,
        vendorGst: initialData.vendorGst,
        vendorAddress: initialData.vendorAddress,
        quotationRef: initialData.quotationRef,
        items: (initialData.items || []).map((it, idx) => ({
          ...it,
          id: it.id || String(idx + 1),
          siNo: it.siNo || idx + 1,
          amount: Math.round((Number(it.quantity) || 0) * (Number(it.rate) || 0) * 100) / 100,
        })),
        terms: { ...initialData.terms },
        includeGstInTotal:
          initialData.includeGstInTotal !== undefined ? initialData.includeGstInTotal : true,
      });
      const matched = vendors.find(
        (v) =>
          v.id === initialData.vendorId ||
          v.vendorName.toLowerCase() === (initialData.vendorName || '').toLowerCase()
      );
      setSelectedVendor(matched || null);
    } else {
      setFormData({
        ...getEmptyPurchaseOrderForm(),
        poNumber: nextPoNumberSuggestion,
        includeGstInTotal: true,
      });
      setSelectedVendor(null);
    }
  }, [open, initialData, nextPoNumberSuggestion, vendors]);

  const handleVendorSelect = (vendor: VendorMaster | null) => {
    setSelectedVendor(vendor);
    if (!vendor) {
      setFormData((prev) => ({
        ...prev,
        vendorId: '',
        vendorName: '',
        vendorGst: '',
        vendorAddress: '',
      }));
      return;
    }

    const addr = vendor.companyAddress;
    const parts = [
      addr?.addressLine1,
      addr?.addressLine2,
      addr?.city,
      addr?.district,
      addr?.state ? `${addr.state}${addr.pinCode ? ` - ${addr.pinCode}` : ''}` : addr?.pinCode,
    ].filter(Boolean);

    setFormData((prev) => ({
      ...prev,
      vendorId: vendor.id,
      vendorName: vendor.vendorName,
      vendorGst: vendor.gstNumber || '',
      vendorAddress: parts.join(', '),
    }));
  };

  const handleItemChange = (index: number, field: keyof PurchaseOrderItem, value: any) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const item = { ...newItems[index], [field]: value };

      if (field === 'quantity' || field === 'rate') {
        const rawQty = field === 'quantity' ? value : item.quantity;
        const rawRate = field === 'rate' ? value : item.rate;
        const qty = rawQty === '' ? 0 : Number(rawQty) || 0;
        const rate = rawRate === '' ? 0 : Number(rawRate) || 0;
        item.amount = Math.round(qty * rate * 100) / 100;
      }

      newItems[index] = item;
      return { ...prev, items: newItems };
    });
  };

  const addItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: String(Date.now()),
          siNo: prev.items.length + 1,
          description: '',
          quantity: 1,
          rate: 0,
          amount: 0,
        },
      ],
    }));
  };

  const removeItemRow = (index: number) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => {
      const filtered = prev.items.filter((_, i) => i !== index);
      return {
        ...prev,
        items: filtered.map((it, i) => ({ ...it, siNo: i + 1 })),
      };
    });
  };

  const computedTotals = useMemo(() => {
    return calculatePurchaseOrderTotals(
      formData.items,
      formData.terms?.gstTax || '',
      formData.includeGstInTotal
    );
  }, [formData.items, formData.terms?.gstTax, formData.includeGstInTotal]);

  const validateForm = (): boolean => {
    if (!formData.vendorName.trim()) {
      setFormError('Please select or enter the Company / Vendor Name.');
      return false;
    }
    if (!formData.poNumber.trim()) {
      setFormError('Purchase Order No. is required.');
      return false;
    }
    if (!formData.date.trim()) {
      setFormError('Purchase Order Date is required.');
      return false;
    }
    if (formData.items.length === 0 || !formData.items.some((it) => it.description.trim())) {
      setFormError('Please provide at least one item description.');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleSubmit = async (andGeneratePdf: boolean) => {
    if (!validateForm()) return;
    const submissionData: PurchaseOrderFormData = {
      ...formData,
      items: computedTotals.items,
      subTotal: computedTotals.subTotal,
      taxPercent: computedTotals.taxPercent,
      taxAmount: computedTotals.taxAmount,
      includeGstInTotal: computedTotals.includeGstInTotal,
      totalAmount: computedTotals.totalAmount,
    };
    await onSave(submissionData, andGeneratePdf);
  };

  const handlePreview = () => {
    if (!formData.vendorName.trim()) {
      setFormError('Please select a company to preview.');
      return;
    }
    setFormError('');
    const draftPo: PurchaseOrder = {
      id: initialData?.id || 'draft',
      poNumber: formData.poNumber || nextPoNumberSuggestion,
      date: formData.date,
      vendorId: formData.vendorId,
      vendorName: formData.vendorName,
      vendorGst: formData.vendorGst,
      vendorAddress: formData.vendorAddress,
      quotationRef: formData.quotationRef,
      items: computedTotals.items,
      subTotal: computedTotals.subTotal,
      taxPercent: computedTotals.taxPercent,
      taxAmount: computedTotals.taxAmount,
      includeGstInTotal: computedTotals.includeGstInTotal,
      totalAmount: computedTotals.totalAmount,
      terms: formData.terms,
      createdBy: initialData?.createdBy || 'Admin',
      updatedBy: 'Admin',
      createdAt: {} as any,
      updatedAt: {} as any,
    };
    onPreview(draftPo);
  };

  return (
    <Dialog
      open={open}
      onClose={() => !isSaving && onClose()}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: '16px', bgcolor: '#F8FAFC', overflow: 'hidden', maxHeight: '92vh' },
        },
      }}
    >
      {/* Clean Modal Header — X close button only */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">
            {initialData ? `Edit Purchase Order — ${initialData.poNumber}` : 'New Purchase Order'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Running PO ID is auto-generated in sequence. Select Vendor Master details and enter line items.
          </p>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={isSaving}
          sx={{ border: '1px solid #E2E8F0', color: '#64748B', width: 32, height: 32 }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <DialogContent sx={{ p: '20px 24px', overflowY: 'auto' }}>
        <div className="flex flex-col gap-4">
          {formError && (
            <Alert severity="error" onClose={() => setFormError('')} sx={{ borderRadius: '10px' }}>
              {formError}
            </Alert>
          )}

          {/* Section 1: Vendor Master Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between pb-2.5 mb-3.5 border-b border-slate-100">
              <h3 className="text-[13.5px] font-bold text-slate-900">1. Vendor Master Details</h3>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-md">
                Fetched from Vendor Master
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1">
                <span className={labelCls}>Select Company / Vendor *</span>
                <Autocomplete
                  options={vendors}
                  loading={loadingVendors}
                  value={selectedVendor}
                  onChange={(_, newValue) => handleVendorSelect(newValue)}
                  getOptionLabel={(option) => `${option.vendorName} (${option.vendorCode})`}
                  renderOption={(props, option) => (
                    <li {...props} key={option.id}>
                      <div className="py-0.5">
                        <div className="text-xs font-bold text-slate-900">{option.vendorName}</div>
                        <div className="text-[11px] text-slate-500">
                          {option.vendorCode} {option.gstNumber ? `• GST: ${option.gstNumber}` : ''}
                        </div>
                      </div>
                    </li>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      size="small"
                      placeholder={loadingVendors ? 'Loading vendors...' : 'Search Vendor Master...'}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          borderRadius: '8px',
                          fontSize: '13px',
                          bgcolor: '#FFFFFF',
                          '& fieldset': { borderColor: '#E2E8F0' },
                          '&:hover fieldset': { borderColor: '#94A3B8' },
                          '&.Mui-focused fieldset': { borderColor: '#0F172A', borderWidth: '1px' },
                        },
                        '& .MuiOutlinedInput-input': { py: '6.5px !important' },
                      }}
                    />
                  )}
                />
              </div>

              <label className="flex flex-col gap-1">
                <span className={labelCls}>Company Name (On PDF) *</span>
                <input
                  type="text"
                  required
                  value={formData.vendorName}
                  onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                  placeholder="Company name printed on PO"
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className={labelCls}>Vendor GST No.</span>
                <input
                  type="text"
                  value={formData.vendorGst}
                  onChange={(e) => setFormData({ ...formData, vendorGst: e.target.value.toUpperCase() })}
                  placeholder="e.g. 29AACCM6499G1ZX"
                  className={`${inputCls} font-mono uppercase`}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className={labelCls}>Company Address</span>
                <input
                  type="text"
                  value={formData.vendorAddress}
                  onChange={(e) => setFormData({ ...formData, vendorAddress: e.target.value })}
                  placeholder="Address line, city, state, pincode..."
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* Section 2: Purchase Order Information */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
              2. Purchase Order Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className={labelCls}>Purchase Order No. (Running ID) *</span>
                <input
                  type="text"
                  readOnly
                  value={formData.poNumber}
                  className={`${inputCls} font-mono font-bold bg-slate-50 text-slate-900`}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelCls}>Date *</span>
                <input
                  type="text"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelCls}>Your Quotation Ref</span>
                <input
                  type="text"
                  value={formData.quotationRef}
                  onChange={(e) => setFormData({ ...formData, quotationRef: e.target.value })}
                  placeholder="e.g. By Telephonic"
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* Section 3: Line Items */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between pb-2.5 mb-3.5 border-b border-slate-100">
              <h3 className="text-[13.5px] font-bold text-slate-900">3. Line Items</h3>
              <Button
                type="button"
                variant="outlined"
                size="small"
                startIcon={<Plus size={14} />}
                onClick={addItemRow}
                sx={{
                  textTransform: 'none',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  color: '#0F172A',
                  borderColor: '#CBD5E1',
                }}
              >
                Add Item
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-2.5 py-2 border-r border-slate-200 text-center w-12">SI.No</th>
                    <th className="px-3 py-2 border-r border-slate-200">Description *</th>
                    <th className="px-3 py-2 border-r border-slate-200 text-right w-28">Qty *</th>
                    <th className="px-3 py-2 border-r border-slate-200 text-right w-32">Rate / Unit *</th>
                    <th className="px-3 py-2 border-r border-slate-200 text-right w-32">Amount</th>
                    <th className="px-2 py-2 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {formData.items.map((item, index) => (
                    <tr key={item.id || index} className="border-b border-slate-100 last:border-b-0">
                      <td className="px-2.5 py-2 border-r border-slate-100 text-center text-xs font-semibold text-slate-500">
                        {item.siNo || index + 1}
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100">
                        <input
                          type="text"
                          placeholder="e.g. Silicon 2202"
                          value={item.description}
                          onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                          className="w-full h-8 px-2.5 rounded-[6px] border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100">
                        <input
                          type="number"
                          step="any"
                          value={item.quantity === 0 && !item.description ? '' : item.quantity}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              'quantity',
                              e.target.value === '' ? '' : parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-full h-8 px-2 rounded-[6px] border border-slate-200 bg-white text-xs text-right font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100">
                        <input
                          type="number"
                          step="any"
                          value={item.rate === 0 && !item.description ? '' : item.rate}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              'rate',
                              e.target.value === '' ? '' : parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-full h-8 px-2 rounded-[6px] border border-slate-200 bg-white text-xs text-right font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right text-xs font-bold font-mono text-slate-900 whitespace-nowrap">
                        ₹ {Number(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <button
                          type="button"
                          disabled={formData.items.length <= 1}
                          onClick={() => removeItemRow(index)}
                          className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary Strip */}
            <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 text-slate-600">
                <span>
                  Subtotal: <strong className="text-slate-900 font-mono">₹{computedTotals.subTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </span>
                {computedTotals.taxPercent > 0 && (
                  <span>
                    GST ({computedTotals.taxPercent}%):{' '}
                    <strong className="text-emerald-700 font-mono">
                      +₹{computedTotals.taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </span>
                )}
                {computedTotals.taxPercent > 0 && (
                  <FormControlLabel
                    sx={{ m: 0 }}
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(computedTotals.includeGstInTotal)}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, includeGstInTotal: e.target.checked }))
                        }
                      />
                    }
                    label={
                      <Typography sx={{ fontSize: '0.75rem', color: '#64748B' }}>
                        Include {computedTotals.taxPercent}% GST in Total
                      </Typography>
                    }
                  />
                )}
              </div>

              <div className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-sm font-mono">
                Total: ₹{computedTotals.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </section>

          {/* Section 4: Terms & Conditions */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-[13.5px] font-bold text-slate-900 pb-2.5 mb-3.5 border-b border-slate-100">
              4. Terms &amp; Conditions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className={labelCls}>Payment Terms</span>
                <input
                  type="text"
                  value={formData.terms.paymentTerms}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      terms: { ...formData.terms, paymentTerms: e.target.value },
                    })
                  }
                  placeholder="45 Days"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelCls}>GST Tax</span>
                <input
                  type="text"
                  value={formData.terms.gstTax}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      terms: { ...formData.terms, gstTax: e.target.value },
                    })
                  }
                  placeholder="18% Extra"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelCls}>Delivery</span>
                <input
                  type="text"
                  value={formData.terms.delivery}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      terms: { ...formData.terms, delivery: e.target.value },
                    })
                  }
                  placeholder="IMMEDIATE."
                  className={inputCls}
                />
              </label>
            </div>
          </section>
        </div>
      </DialogContent>

      {/* Modal Footer */}
      <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <Button
          type="button"
          variant="outlined"
          disabled={isSaving}
          startIcon={<Eye size={14} />}
          onClick={handlePreview}
          sx={{
            textTransform: 'none',
            borderRadius: '10px',
            fontWeight: 600,
            color: '#0F172A',
            borderColor: '#CBD5E1',
          }}
        >
          Preview PDF
        </Button>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outlined"
            disabled={isSaving}
            onClick={onClose}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 600,
              color: '#0F172A',
              borderColor: '#CBD5E1',
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="outlined"
            disabled={isSaving}
            startIcon={isSaving ? <CircularProgress size={14} /> : <Save size={14} />}
            onClick={() => handleSubmit(false)}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 600,
              color: '#0F172A',
              borderColor: '#CBD5E1',
            }}
          >
            {initialData ? 'Update Only' : 'Save Only'}
          </Button>
          <Button
            type="button"
            variant="contained"
            disabled={isSaving}
            startIcon={isSaving ? <CircularProgress size={14} color="inherit" /> : <FileDown size={15} />}
            onClick={() => handleSubmit(true)}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              bgcolor: '#0B0F17',
              '&:hover': { bgcolor: '#1E293B' },
            }}
          >
            {initialData ? 'Update & Download PDF' : 'Save & Download PDF'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
