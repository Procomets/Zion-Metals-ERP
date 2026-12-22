import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Pagination,
  Snackbar,
  Typography,
} from '@mui/material';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Filter,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { subscribeMaterials } from '../../masterController/services/materialMaster.service';
import type { MaterialMaster } from '../../masterController/types/materialMaster.types';
import { subscribeWarehouseStockMap } from '../../warehouse/services/warehouse.service';
import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import {
  DEFAULT_TAX_ISSUE_SETTINGS,
  subscribeTaxIssueSettings,
} from '../../generalSettings/services/generalSettings.service';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import { fmtIsoDateDisplay } from '../../invoiceDc/services/invoiceDc.service';
import {
  downloadDeliveryNotePdf,
  downloadNormalInvoicePdf,
} from '../../invoiceDc/utils/invoiceDcPdf';
import {
  addRawMaterialSale,
  deleteRawMaterialSale,
  rawMaterialSaleToBillingForm,
  subscribeRawMaterialSales,
  updateRawMaterialSale,
} from '../services/rawMaterialSales.service';
import type {
  RawMaterialSaleEntry,
  RawMaterialSaleFormData,
} from '../types/rawMaterialSales.types';
import { RawMaterialSaleDialog } from '../components/RawMaterialSaleDialog';

type SortKey = 'saleNumber' | 'saleDate' | 'customerName' | 'totalQuantity' | 'totalAmount';

const RawMaterialSalesPage = () => {
  const { user, profile, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('rawMaterialSales');
  const canDelete = canDeleteModule('rawMaterialSales');

  const [sales, setSales] = useState<RawMaterialSaleEntry[]>([]);
  const [materials, setMaterials] = useState<MaterialMaster[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [vendors, setVendors] = useState<VendorMaster[]>([]);
  const [taxSettings, setTaxSettings] = useState<TaxIssueSettings>(DEFAULT_TAX_ISSUE_SETTINGS);
  const [loading, setLoading] = useState(true);

  // Table controls (erp-table-controls)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<SortKey>('saleDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(12);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Dialogs & notifications
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editSale, setEditSale] = useState<RawMaterialSaleEntry | null>(null);
  const [toast, setToast] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    setLoading(true);
    const unsubSales = subscribeRawMaterialSales((list) => {
      setSales(list);
      setLoading(false);
    });
    const unsubMats = subscribeMaterials(setMaterials);
    const unsubStock = subscribeWarehouseStockMap(setStockMap);
    const unsubTax = subscribeTaxIssueSettings(setTaxSettings);
    fetchVendors().then(setVendors).catch(console.error);

    return () => {
      unsubSales();
      unsubMats();
      unsubStock();
      unsubTax();
    };
  }, []);

  const customers = useMemo(
    () =>
      vendors.filter(
        (v) => v.status === 'Active' && (v.vendorCategory === 'Customer' || v.vendorCategory === 'Both')
      ),
    [vendors]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((s) => {
      const matText = (s.items || [])
        .map((i) => `${i.materialCode} ${i.materialName} ${i.hsnSacCode}`)
        .join(' ');
      const vals: Record<string, string> = {
        saleNumber: `${s.saleNumber} ${s.invoiceNo} ${s.dcNo}`,
        saleDate: s.saleDate || '',
        customerName: `${s.customerName} ${s.buyer?.gstin || ''}`,
        materials: matText,
        vehicleNumber: s.vehicleNumber || '',
      };

      if (q) {
        if (searchColumn === 'all') {
          if (!Object.values(vals).some((v) => v.toLowerCase().includes(q))) return false;
        } else if (!(vals[searchColumn] || '').toLowerCase().includes(q)) {
          return false;
        }
      }

      for (const [k, fv] of Object.entries(colFilters)) {
        const clean = fv.trim().toLowerCase();
        if (clean && !(vals[k] || '').toLowerCase().includes(clean)) return false;
      }
      return true;
    });
  }, [sales, searchQuery, searchColumn, colFilters]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va || '').localeCompare(String(vb || ''))
        : String(vb || '').localeCompare(String(va || ''));
    });
  }, [filtered, sortKey, sortDir]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchColumn, colFilters]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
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

  // KPI Totals
  const totalSoldQty = sales.reduce((s, r) => s + (Number(r.totalQuantity) || 0), 0);
  const totalRevenue = sales.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0);
  const inStockCount = materials.filter((m) => {
    const stock = stockMap[m.id] ?? stockMap[m.materialId] ?? stockMap[(m.materialCode || '').toUpperCase()] ?? 0;
    return m.status === 'Active' && stock > 0;
  }).length;

  const handleSave = async (form: RawMaterialSaleFormData) => {
    const userName = profile?.name || user?.email || 'Admin';
    if (editSale) {
      await updateRawMaterialSale(editSale.id, form, stockMap, userName);
      setToast({ open: true, message: `Updated ${editSale.saleNumber} & adjusted Warehouse stock.`, severity: 'success' });
    } else {
      await addRawMaterialSale(form, sales, stockMap, userName);
      setToast({ open: true, message: 'Raw material sale recorded & Warehouse stock deducted.', severity: 'success' });
    }
  };

  const handleDelete = async (sale: RawMaterialSaleEntry) => {
    if (!window.confirm(`Delete ${sale.saleNumber}? Sold quantities will be restored to Warehouse.`)) return;
    try {
      await deleteRawMaterialSale(sale);
      setToast({ open: true, message: `Deleted ${sale.saleNumber} and restored stock.`, severity: 'success' });
    } catch (err: any) {
      setToast({ open: true, message: err?.message || 'Failed to delete sale.', severity: 'error' });
    }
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
              Raw Material Trading &amp; Sales
            </Typography>
            <Chip label={`${sorted.length} Records`} size="small" sx={{ fontSize: '0.7rem', fontWeight: 700, bgcolor: '#F1F5F9', color: '#0F172A' }} />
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
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Sale / Invoice" colKey="saleNumber" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Date" colKey="saleDate" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200">
                <SortHeader label="Customer" colKey="customerName" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Raw Materials, HSN &amp; Rate
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-right">
                <SortHeader label="Qty" colKey="totalQuantity" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-right">
                <SortHeader label="Invoice Value" colKey="totalAmount" />
              </th>
              <th className="px-3.5 py-3 whitespace-nowrap">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Invoice &amp; Actions
                  </span>
                  {!tableMaximized && (
                    <IconButton size="small" onClick={() => setTableMaximized(true)} sx={{ color: '#64748B', p: 0.5 }}>
                      <Maximize2 size={13} />
                    </IconButton>
                  )}
                </div>
              </th>
            </tr>

            {showColumnFilters && (
              <tr className="bg-slate-50/70 border-b border-slate-200">
                {[
                  { key: 'saleNumber', ph: 'Filter sale/INV...' },
                  { key: 'saleDate', ph: 'Filter date...' },
                  { key: 'customerName', ph: 'Filter customer...' },
                  { key: 'materials', ph: 'Filter material/HSN...' },
                  { key: '', ph: '' },
                  { key: '', ph: '' },
                  { key: '', ph: '' },
                ].map((c, idx) => (
                  <th key={idx} className="px-3 py-2 border-r border-slate-200 last:border-r-0">
                    {c.key ? (
                      <input
                        type="text"
                        value={colFilters[c.key] || ''}
                        onChange={(e) => setColFilters((p) => ({ ...p, [c.key]: e.target.value }))}
                        placeholder={c.ph}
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
                <td colSpan={7} className="py-12 text-center">
                  <CircularProgress size={24} sx={{ color: '#0B0F17' }} />
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                  No raw material sales recorded yet. Click &quot;+ Sell Raw Material&quot; to create one.
                </td>
              </tr>
            ) : (
              paged.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap">
                    <div className="font-mono text-xs font-bold text-slate-900">{s.saleNumber}</div>
                    <div className="text-[11px] font-mono text-slate-500">INV: {s.invoiceNo}</div>
                  </td>
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs font-medium text-slate-700">
                    {fmtIsoDateDisplay(s.saleDate)}
                  </td>
                  <td className="px-3.5 py-3 border-r border-slate-100">
                    <div className="text-xs font-bold text-slate-900">{s.customerName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {s.buyer?.gstin ? `GSTIN: ${s.buyer.gstin}` : s.vehicleNumber || '—'}
                    </div>
                  </td>
                  <td className="px-3.5 py-3 border-r border-slate-100">
                    <div className="flex flex-col gap-0.5">
                      {(s.items || []).map((it, idx) => (
                        <div key={idx} className="text-xs text-slate-800">
                          <span className="font-semibold">{it.materialCode}</span> ({it.quantity} {it.unit} × ₹{it.sellingPricePerUnit})
                          <span className="text-[11px] text-slate-500 font-mono ml-1.5">HSN: {it.hsnSacCode}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-right font-mono text-xs font-semibold text-slate-900">
                    {s.totalQuantity.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-right">
                    <div className="font-mono text-xs font-bold text-slate-900">
                      ₹{s.totalAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Taxable: ₹{s.taxableValue.toLocaleString('en-IN')}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => downloadNormalInvoicePdf(rawMaterialSaleToBillingForm(s, taxSettings), taxSettings)}
                        sx={{
                          textTransform: 'none',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          px: 1.15,
                          py: 0.35,
                          bgcolor: '#D0EFEF',
                          borderColor: '#AEE3E0',
                          color: '#0F4C5C',
                          '&:hover': { bgcolor: '#BFE7E6' },
                        }}
                      >
                        Invoice PDF
                      </Button>

                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => downloadDeliveryNotePdf(rawMaterialSaleToBillingForm(s, taxSettings), taxSettings)}
                        sx={{
                          textTransform: 'none',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          px: 1.15,
                          py: 0.35,
                          bgcolor: '#AEE3E0',
                          borderColor: '#84CFCB',
                          color: '#0B3B49',
                          '&:hover': { bgcolor: '#9AD8D5' },
                        }}
                      >
                        DC PDF
                      </Button>

                      {canEdit && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => {
                            setEditSale(s);
                            setDialogOpen(true);
                          }}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1.15,
                            py: 0.35,
                            borderColor: '#CBD5E1',
                            color: '#0F172A',
                          }}
                        >
                          Edit
                        </Button>
                      )}

                      {canDelete && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => handleDelete(s)}
                          sx={{
                            textTransform: 'none',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            px: 1.15,
                            py: 0.35,
                            bgcolor: '#FEF2F2',
                            borderColor: '#FECACA',
                            color: '#B91C1C',
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 font-medium">
          Showing {paged.length} of {sorted.length} raw material sales
        </span>
        <Pagination count={totalPages} page={currentPage} onChange={(_, p) => setCurrentPage(p)} size="small" shape="rounded" />
      </div>
    </Box>
  );

  return (
    <div className="max-w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Raw Material Trading &amp; Sales</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Sell available Warehouse raw materials with Material Master HSN/SAC codes, custom selling rates, and Tax Invoice / DC PDF generation.
          </p>
        </div>

        {canEdit && (
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => {
              setEditSale(null);
              setDialogOpen(true);
            }}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.82rem',
              bgcolor: '#0B0F17',
              '&:hover': { bgcolor: '#1E293B' },
            }}
          >
            Sell Raw Material
          </Button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { label: 'TOTAL SALES', value: String(sales.length) },
          { label: 'IN-STOCK MATERIALS', value: String(inStockCount) },
          { label: 'TOTAL QTY SOLD', value: `${totalSoldQty.toLocaleString('en-IN')} Kg` },
          { label: 'TOTAL TRADING VALUE', value: `₹${Math.round(totalRevenue).toLocaleString('en-IN')}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sale no, invoice no, customer, or material..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
          />
        </div>

        <select
          value={searchColumn}
          onChange={(e) => setSearchColumn(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
        >
          <option value="all">All Columns</option>
          <option value="saleNumber">Sale / Invoice No</option>
          <option value="customerName">Customer</option>
          <option value="materials">Material / HSN</option>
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

      {tableMaximized && (
        <div className="fixed inset-0 bg-black/50 z-[1290]" onClick={() => setTableMaximized(false)} />
      )}
      {renderTableCard()}

      <RawMaterialSaleDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        editSale={editSale}
        existingSales={sales}
        materials={materials}
        stockMap={stockMap}
        customers={customers}
        taxSettings={taxSettings}
        canEdit={canEdit}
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

export default RawMaterialSalesPage;
