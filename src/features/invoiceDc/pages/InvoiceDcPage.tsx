import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Pagination,
  Snackbar,
  Alert,
  Typography,
} from '@mui/material';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Filter,
  Maximize2,
  Minimize2,
  Search,
  X,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../../../context/AuthContext';
import { fetchDispatches } from '../../dispatch/services/dispatch.service';
import type { DispatchEntry } from '../../dispatch/types/dispatch.types';
import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import { subscribeAlloys } from '../../alloyMaster/services/alloyMaster.service';
import type { AlloyMaster } from '../../alloyMaster/types/alloyMaster.types';
import { fetchCostLedger } from '../../costLedger/services/costLedger.service';
import type { CostLedgerEntry } from '../../costLedger/types/costLedger.types';
import {
  DEFAULT_TAX_ISSUE_SETTINGS,
  subscribeTaxIssueSettings,
} from '../../generalSettings/services/generalSettings.service';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import {
  DEFAULT_GST_API_CONFIG,
  type DispatchBillingDoc,
  type DispatchBillingFormData,
} from '../types/invoiceDc.types';
import {
  buildBillingDefaultsFromDispatch,
  cancelGstEInvoice,
  deleteDispatchBillingDoc,
  fmtIsoDateDisplay,
  saveDispatchBillingDoc,
  subscribeDispatchBillingDocs,
} from '../services/invoiceDc.service';
import {
  downloadDeliveryNotePdf,
  downloadEInvoicePdf,
  downloadEWayBillPdf,
  downloadNormalInvoicePdf,
} from '../utils/invoiceDcPdf';
import { BillingEditDialog } from '../components/BillingEditDialog';

type SortKey = 'dispatchNumber' | 'dispatchDateStr' | 'customerName' | 'alloyType' | 'quantityKg' | 'totalAmount';

interface CombinedRow {
  dispatch: DispatchEntry;
  savedDoc?: DispatchBillingDoc;
  effective: DispatchBillingFormData;
  isConfigured: boolean;
}

const InvoiceDcPage = () => {
  const { user, profile, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('invoiceDc');
  const canDelete = canDeleteModule('invoiceDc');

  const [dispatches, setDispatches] = useState<DispatchEntry[]>([]);
  const [vendors, setVendors] = useState<VendorMaster[]>([]);
  const [alloys, setAlloys] = useState<AlloyMaster[]>([]);
  const [costEntries, setCostEntries] = useState<CostLedgerEntry[]>([]);
  const [billingDocs, setBillingDocs] = useState<DispatchBillingDoc[]>([]);
  const [taxSettings, setTaxSettings] = useState<TaxIssueSettings>(DEFAULT_TAX_ISSUE_SETTINGS);
  const gstConfig = DEFAULT_GST_API_CONFIG;
  const [loading, setLoading] = useState(true);

  // Table Controls (erp-table-controls skill pattern)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<string>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<SortKey>('dispatchDateStr');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(12);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Dialogs
  const [editingForm, setEditingForm] = useState<DispatchBillingFormData | null>(null);
  const [toast, setToast] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [dList, vList, cList] = await Promise.all([
          fetchDispatches(),
          fetchVendors(),
          fetchCostLedger(),
        ]);
        if (!active) return;
        setDispatches(dList);
        setVendors(vList);
        setCostEntries(cList);
      } catch (err) {
        console.error('Failed to load Invoice & DC data', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();

    const unsubAlloys = subscribeAlloys(setAlloys);
    const unsubBilling = subscribeDispatchBillingDocs(setBillingDocs);
    const unsubTax = subscribeTaxIssueSettings(setTaxSettings);

    return () => {
      active = false;
      unsubAlloys();
      unsubBilling();
      unsubTax();
    };
  }, []);

  // Build rows STRICTLY from completed Dispatch entries
  const rows: CombinedRow[] = useMemo(() => {
    const billingByDispatch = new Map(billingDocs.map((b) => [b.dispatchId, b]));
    const vendorById = new Map(vendors.map((v) => [v.id, v]));
    const alloyByCode = new Map(alloys.map((a) => [a.alloyCode.toUpperCase(), a]));

    return dispatches.map((d) => {
      const savedDoc = billingByDispatch.get(d.id);
      if (savedDoc) {
        const { id: _id, createdBy: _cb, createdAt: _ca, updatedBy: _ub, updatedAt: _ua, ...rest } = savedDoc;
        void _id; void _cb; void _ca; void _ub; void _ua;
        return {
          dispatch: d,
          savedDoc,
          effective: rest,
          isConfigured: true,
        };
      }
      const vendor = vendorById.get(d.customerId);
      const alloy = alloyByCode.get((d.alloyType || '').toUpperCase());
      const defaults = buildBillingDefaultsFromDispatch(
        d,
        vendor,
        alloy,
        costEntries,
        taxSettings,
        billingDocs
      );
      return {
        dispatch: d,
        effective: defaults,
        isConfigured: false,
      };
    });
  }, [dispatches, billingDocs, vendors, alloys, costEntries, taxSettings]);

  // Filtering
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const vals: Record<string, string> = {
        dispatchNumber: r.dispatch.dispatchNumber || '',
        dispatchDateStr: r.effective.dispatchDateStr || '',
        customerName: r.effective.buyer.name || r.dispatch.customerName || '',
        alloyType: `${r.dispatch.alloyType} ${r.effective.hsnSac}`,
        invoiceNo: `${r.effective.invoiceNo} ${r.effective.dcNo} ${r.effective.ewbNo}`,
        vehicleNumber: r.effective.vehicleNumber || '',
      };

      if (q) {
        if (searchColumn === 'all') {
          const hit = Object.values(vals).some((v) => v.toLowerCase().includes(q));
          if (!hit) return false;
        } else if (!(vals[searchColumn] || '').toLowerCase().includes(q)) {
          return false;
        }
      }

      for (const [k, fv] of Object.entries(colFilters)) {
        const clean = fv.trim().toLowerCase();
        if (clean && !(vals[k] || '').toLowerCase().includes(clean)) {
          return false;
        }
      }
      return true;
    });
  }, [rows, searchQuery, searchColumn, colFilters]);

  // Sorting
  const sortedRows = useMemo(() => {
    return [...filteredRows].sort((a, b) => {
      let va: string | number = '';
      let vb: string | number = '';
      if (sortKey === 'dispatchNumber') {
        va = a.dispatch.dispatchNumber;
        vb = b.dispatch.dispatchNumber;
      } else if (sortKey === 'dispatchDateStr') {
        va = a.effective.dispatchDateStr;
        vb = b.effective.dispatchDateStr;
      } else if (sortKey === 'customerName') {
        va = a.effective.buyer.name;
        vb = b.effective.buyer.name;
      } else if (sortKey === 'alloyType') {
        va = a.dispatch.alloyType;
        vb = b.dispatch.alloyType;
      } else if (sortKey === 'quantityKg') {
        va = a.effective.quantityKg;
        vb = b.effective.quantityKg;
      } else if (sortKey === 'totalAmount') {
        va = a.effective.totalAmount;
        vb = b.effective.totalAmount;
      }
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [filteredRows, sortKey, sortDir]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchColumn, colFilters]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const pagedRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const SortHeader = ({ label, colKey }: { label: string; colKey: SortKey }) => (
    <button
      type="button"
      onClick={() => handleSort(colKey)}
      className="flex items-center justify-between w-full gap-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 cursor-pointer"
    >
      <span>{label}</span>
      {sortKey === colKey ? (
        sortDir === 'asc' ? (
          <ArrowUp size={12} className="text-slate-900 shrink-0" />
        ) : (
          <ArrowDown size={12} className="text-slate-900 shrink-0" />
        )
      ) : (
        <ArrowUpDown size={12} className="text-slate-400 shrink-0" />
      )}
    </button>
  );

  // KPI metrics
  const configuredCount = rows.filter((r) => r.isConfigured).length;
  const eInvoiceCount = rows.filter((r) => Boolean(r.effective.irn?.trim())).length;
  const totalValue = rows.reduce((s, r) => s + (r.effective.totalAmount || 0), 0);

  const handleSaveBilling = async (form: DispatchBillingFormData) => {
    const userName = profile?.name || user?.email || 'Admin';
    await saveDispatchBillingDoc(form, userName);
    setToast({ open: true, message: `Saved billing record for ${form.dispatchNumber}.`, severity: 'success' });
  };

  const handleResetBilling = async (row: CombinedRow) => {
    if (!row.isConfigured) return;
    await deleteDispatchBillingDoc(row.dispatch.id);
    setToast({ open: true, message: `Reset custom billing data for ${row.dispatch.dispatchNumber}.`, severity: 'info' });
  };

  const ensureAndDownload = async (
    row: CombinedRow,
    kind: 'NORMAL' | 'EINVOICE' | 'EWAYBILL' | 'DC'
  ) => {
    const data = row.effective;
    if (kind === 'DC') {
      downloadDeliveryNotePdf(data, taxSettings);
      return;
    }
    if (kind === 'NORMAL') {
      downloadNormalInvoicePdf(data, taxSettings);
      return;
    }
    if (kind === 'EINVOICE') {
      await downloadEInvoicePdf(data, taxSettings);
      return;
    }
    await downloadEWayBillPdf(data, taxSettings);
  };

  const renderTableCard = () => (
    <Box
      sx={
        tableMaximized
          ? {
              position: 'fixed',
              top: '3vh',
              left: '3vw',
              width: '94vw',
              height: '94vh',
              zIndex: 1300,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
            }
          : {
              bgcolor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              overflow: 'hidden',
            }
      }
    >
      {tableMaximized && (
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: '#0F172A' }}>
              Invoice, e-Invoice, e-Way Bill &amp; DC Generation
            </Typography>
            <Chip
              label={`${sortedRows.length} Records`}
              size="small"
              sx={{ fontSize: '0.7rem', fontWeight: 700, bgcolor: '#F1F5F9', color: '#0F172A' }}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="small"
              variant="outlined"
              startIcon={<Minimize2 size={14} />}
              onClick={() => setTableMaximized(false)}
              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600, color: '#0F172A', borderColor: '#CBD5E1' }}
            >
              Restore View
            </Button>
            <IconButton size="small" onClick={() => setTableMaximized(false)}>
              <X size={16} />
            </IconButton>
          </div>
        </div>
      )}

      <div className="overflow-x-auto flex-1">
        <table className="w-full min-w-[980px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap w-[105px]">
                <SortHeader label="Dispatch" colKey="dispatchNumber" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap w-[95px]">
                <SortHeader label="Date" colKey="dispatchDateStr" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 min-w-[190px]">
                <SortHeader label="Customer & GSTIN" colKey="customerName" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap w-[115px]">
                <SortHeader label="Alloy & HSN" colKey="alloyType" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-right w-[90px]">
                <SortHeader label="Qty (KGS)" colKey="quantityKg" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-right w-[115px]">
                <SortHeader label="Value" colKey="totalAmount" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-500 w-[145px]">
                Doc Refs &amp; Status
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-500 w-[210px]">
                PDF Generation
              </th>
              <th className="px-3.5 py-3 whitespace-nowrap w-[100px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Actions
                  </span>
                  {!tableMaximized && (
                    <IconButton
                      size="small"
                      onClick={() => setTableMaximized(true)}
                      title="Maximize Table"
                      sx={{ color: '#64748B', p: 0.5 }}
                    >
                      <Maximize2 size={13} />
                    </IconButton>
                  )}
                </div>
              </th>
            </tr>

            {showColumnFilters && (
              <tr className="bg-slate-50/70 border-b border-slate-200">
                {[
                  { key: 'dispatchNumber', ph: 'Filter dispatch...' },
                  { key: 'dispatchDateStr', ph: 'Filter date...' },
                  { key: 'customerName', ph: 'Filter customer...' },
                  { key: 'alloyType', ph: 'Filter alloy/HSN...' },
                  { key: '', ph: '' },
                  { key: '', ph: '' },
                  { key: 'invoiceNo', ph: 'Filter INV/DC/EWB...' },
                  { key: '', ph: '' },
                  { key: '', ph: '' },
                ].map((col, idx) => (
                  <th key={idx} className="px-3 py-2 border-r border-slate-200 last:border-r-0">
                    {col.key ? (
                      <input
                        type="text"
                        value={colFilters[col.key] || ''}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, [col.key]: e.target.value }))
                        }
                        placeholder={col.ph}
                        className="w-full h-8 px-2.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-slate-900 font-normal"
                      />
                    ) : null}
                  </th>
                ))}
              </tr>
            )}
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <CircularProgress size={24} sx={{ color: '#0B0F17' }} />
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                  No completed dispatch entries found. Create a dispatch in Dispatch Management first.
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => {
                const { dispatch, effective, isConfigured } = row;
                const dDate =
                  dispatch.dispatchDate instanceof Timestamp
                    ? dispatch.dispatchDate.toDate().toISOString().slice(0, 10)
                    : effective.dispatchDateStr;
                return (
                  <tr
                    key={dispatch.id}
                    className="border-b border-slate-100 hover:bg-slate-50/60 transition-colors"
                  >
                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap align-middle">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {dispatch.dispatchNumber}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {effective.vehicleNumber || '—'}
                      </div>
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs font-medium text-slate-700 align-middle">
                      {fmtIsoDateDisplay(dDate)}
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 align-middle">
                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {effective.buyer.name || dispatch.customerName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {effective.buyer.gstin ? `GSTIN: ${effective.buyer.gstin}` : 'Unregistered / No GSTIN'}
                      </div>
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap align-middle">
                      <div className="text-xs font-bold text-slate-900">{dispatch.alloyType}</div>
                      <div className="text-[11px] text-slate-500 font-mono">HSN: {effective.hsnSac}</div>
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-right font-mono text-xs font-semibold text-slate-900 align-middle">
                      {effective.quantityKg.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-right align-middle">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        ₹{effective.totalAmount.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        @ ₹{Number(effective.ratePerKg || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}/kg
                      </div>
                    </td>

                    <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap align-middle">
                      <div className="flex flex-col gap-0.5 text-[11px]">
                        <span className="font-mono font-semibold text-slate-800">
                          INV: {effective.invoiceNo}
                        </span>
                        <span className="font-mono text-slate-500">
                          DC: {effective.dcNo}
                        </span>
                        <span className="font-mono text-slate-500">
                          {effective.irn ? 'IRN Ready' : 'IRN Pending'}
                          {effective.ewbNo ? ` · EWB ${effective.ewbNo}` : ''}
                        </span>
                      </div>
                    </td>

                    {/* 2-Line Structured PDF Generation Cell */}
                    <td className="px-3.5 py-2.5 border-r border-slate-100 align-middle">
                      <div className="grid grid-cols-2 gap-1.5 w-[196px]">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => ensureAndDownload(row, 'NORMAL')}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1,
                            py: 0.35,
                            bgcolor: '#D0EFEF',
                            borderColor: '#AEE3E0',
                            color: '#0F4C5C',
                            '&:hover': { bgcolor: '#BFE7E6', borderColor: '#84CFCB' },
                          }}
                        >
                          Normal INV
                        </Button>

                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => ensureAndDownload(row, 'EINVOICE')}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1,
                            py: 0.35,
                            bgcolor: '#AEE3E0',
                            borderColor: '#84CFCB',
                            color: '#0B3B49',
                            '&:hover': { bgcolor: '#9AD8D5', borderColor: '#6BBFB9' },
                          }}
                        >
                          e-Invoice
                        </Button>

                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => ensureAndDownload(row, 'DC')}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1,
                            py: 0.35,
                            bgcolor: '#D0EFEF',
                            borderColor: '#AEE3E0',
                            color: '#0F4C5C',
                            '&:hover': { bgcolor: '#BFE7E6', borderColor: '#84CFCB' },
                          }}
                        >
                          DC
                        </Button>

                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => ensureAndDownload(row, 'EWAYBILL')}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1,
                            py: 0.35,
                            bgcolor: '#AEE3E0',
                            borderColor: '#84CFCB',
                            color: '#0B3B49',
                            '&:hover': { bgcolor: '#9AD8D5', borderColor: '#6BBFB9' },
                          }}
                        >
                          e-Way Bill
                        </Button>
                      </div>
                    </td>

                    {/* Actions Cell */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap align-middle">
                      <div className="flex flex-col gap-1 items-start">
                        <Button
                          size="small"
                          variant={isConfigured ? 'outlined' : 'contained'}
                          onClick={() => setEditingForm({ ...effective })}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1.4,
                            py: 0.35,
                            width: '100%',
                            ...(isConfigured
                              ? {
                                  bgcolor: '#F8FAFC',
                                  borderColor: '#CBD5E1',
                                  color: '#0F172A',
                                  '&:hover': { bgcolor: '#F1F5F9' },
                                }
                              : {
                                  bgcolor: '#0B0F17',
                                  color: '#FFFFFF',
                                  '&:hover': { bgcolor: '#1E293B' },
                                }),
                          }}
                        >
                          {isConfigured ? 'Edit' : 'Configure'}
                        </Button>

                        {effective.irn && (canEdit || canDelete) && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={async () => {
                              if (!window.confirm(`Cancel e-Invoice IRN ${effective.irn}?`)) return;
                              try {
                                const res = await cancelGstEInvoice(effective.irn, row.savedDoc?.id);
                                setToast({ open: true, message: res.message, severity: 'success' });
                              } catch (err: any) {
                                setToast({
                                  open: true,
                                  message: err?.message || 'Failed to cancel e-Invoice.',
                                  severity: 'error',
                                });
                              }
                            }}
                            sx={{
                              textTransform: 'none',
                              borderRadius: '6px',
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              px: 1.2,
                              py: 0.25,
                              width: '100%',
                              bgcolor: '#FFF7ED',
                              borderColor: '#FED7AA',
                              color: '#C2410C',
                              '&:hover': { bgcolor: '#FFEDD5' },
                            }}
                          >
                            Cancel e-Invoice
                          </Button>
                        )}

                        {isConfigured && canDelete && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => handleResetBilling(row)}
                            sx={{
                              textTransform: 'none',
                              borderRadius: '6px',
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              px: 1.2,
                              py: 0.25,
                              width: '100%',
                              bgcolor: '#FEF2F2',
                              borderColor: '#FECACA',
                              color: '#B91C1C',
                              '&:hover': { bgcolor: '#FEE2E2' },
                            }}
                          >
                            Reset
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 font-medium">
          Showing {pagedRows.length} of {sortedRows.length} completed dispatches
        </span>
        <Pagination
          count={totalPages}
          page={currentPage}
          onChange={(_, p) => setCurrentPage(p)}
          size="small"
          shape="rounded"
        />
      </div>
    </Box>
  );

  return (
    <div className="max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Invoice &amp; DC Generation</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Generate Tax Invoices, GST e-Invoices, e-Way Bills, and Delivery Notes (DC) strictly from completed dispatches.
          </p>
        </div>

      </div>

      {/* Clean Minimal KPI Strip (no icons) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { label: 'DISPATCHES READY', value: String(rows.length) },
          { label: 'CONFIGURED BILLING DOCS', value: String(configuredCount) },
          { label: 'E-INVOICES (IRN)', value: String(eInvoiceCount) },
          { label: 'TOTAL BILLABLE VALUE', value: `₹${Math.round(totalValue).toLocaleString('en-IN')}` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-4"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {kpi.label}
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Toolbar Card (erp-table-controls) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dispatch no, customer, alloy, invoice or DC..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
          />
        </div>

        <select
          value={searchColumn}
          onChange={(e) => setSearchColumn(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
        >
          <option value="all">All Columns</option>
          <option value="dispatchNumber">Dispatch No</option>
          <option value="customerName">Customer</option>
          <option value="alloyType">Alloy / HSN</option>
          <option value="invoiceNo">Invoice / DC / EWB</option>
          <option value="vehicleNumber">Vehicle No</option>
        </select>

        <Button
          variant={showColumnFilters ? 'contained' : 'outlined'}
          startIcon={<Filter size={14} />}
          onClick={() => setShowColumnFilters((s) => !s)}
          sx={{
            height: 40,
            textTransform: 'none',
            borderRadius: '10px',
            fontWeight: 600,
            fontSize: '0.8rem',
            ...(showColumnFilters
              ? { bgcolor: '#0B0F17', color: '#FFFFFF' }
              : { bgcolor: '#FFFFFF', color: '#0F172A', borderColor: '#E2E8F0' }),
          }}
        >
          Column Filters
        </Button>
      </div>

      {/* Table */}
      {tableMaximized && (
        <div
          className="fixed inset-0 bg-black/50 z-[1290]"
          onClick={() => setTableMaximized(false)}
        />
      )}
      {renderTableCard()}

      {/* Dialogs */}
      <BillingEditDialog
        open={Boolean(editingForm)}
        onClose={() => setEditingForm(null)}
        initialForm={editingForm}
        taxSettings={taxSettings}
        gstConfig={gstConfig}
        canEdit={canEdit}
        onSave={handleSaveBilling}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((t) => ({ ...t, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

export default InvoiceDcPage;
