import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Pagination,
  Typography,
} from '@mui/material';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Filter,
  Maximize2,
  Minimize2,
  Search,
  X,
} from 'lucide-react';
import type { PurchaseOrder } from '../types/purchaseOrder.types';

type SortKey = 'poNumber' | 'date' | 'vendorName' | 'totalAmount' | 'quotationRef';

interface Props {
  orders: PurchaseOrder[];
  loading: boolean;
  canEdit?: boolean;
  canDelete: boolean;
  onEdit: (order: PurchaseOrder) => void;
  onDelete: (order: PurchaseOrder) => void;
  onGeneratePdf: (order: PurchaseOrder) => void;
  onPreview: (order: PurchaseOrder) => void;
}

export const PurchaseOrderHistory: React.FC<Props> = ({
  orders,
  loading,
  canEdit = true,
  canDelete,
  onEdit,
  onDelete,
  onGeneratePdf,
  onPreview,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<SortKey>('poNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(12);
  const [tableMaximized, setTableMaximized] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const itemsSummary = (o.items || []).map((i) => i.description).join(' ');
      if (q) {
        if (searchColumn === 'all') {
          const hay = [
            o.poNumber,
            o.date,
            o.vendorName,
            o.vendorGst,
            itemsSummary,
            o.quotationRef,
          ]
            .map((v) => String(v || '').toLowerCase())
            .join(' ');
          if (!hay.includes(q)) return false;
        } else {
          const fieldVal =
            searchColumn === 'items'
              ? itemsSummary
              : String((o as any)[searchColumn] || '');
          if (!fieldVal.toLowerCase().includes(q)) return false;
        }
      }

      if (colFilters.poNumber && !String(o.poNumber || '').toLowerCase().includes(colFilters.poNumber.toLowerCase())) {
        return false;
      }
      if (colFilters.date && !String(o.date || '').toLowerCase().includes(colFilters.date.toLowerCase())) {
        return false;
      }
      if (
        colFilters.vendorName &&
        !`${o.vendorName || ''} ${o.vendorGst || ''}`.toLowerCase().includes(colFilters.vendorName.toLowerCase())
      ) {
        return false;
      }
      if (colFilters.items && !itemsSummary.toLowerCase().includes(colFilters.items.toLowerCase())) {
        return false;
      }
      if (colFilters.quotationRef && !String(o.quotationRef || '').toLowerCase().includes(colFilters.quotationRef.toLowerCase())) {
        return false;
      }

      return true;
    });
  }, [orders, searchQuery, searchColumn, colFilters]);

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
      className="flex items-center justify-between w-full gap-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 cursor-pointer"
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

  const handleDeleteConfirm = () => {
    if (deleteTarget) {
      onDelete(deleteTarget);
      setDeleteTarget(null);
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
              Purchase Orders
            </Typography>
            <Chip
              label={`${sorted.length} Records`}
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
              sx={{
                textTransform: 'none',
                borderRadius: '8px',
                fontWeight: 600,
                color: '#0F172A',
                borderColor: '#CBD5E1',
              }}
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
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="PO Number" colKey="poNumber" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Date" colKey="date" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200">
                <SortHeader label="Vendor & GST" colKey="vendorName" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Items
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap text-right">
                <SortHeader label="Amount" colKey="totalAmount" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Quotation Ref" colKey="quotationRef" />
              </th>
              <th className="px-3.5 py-3 whitespace-nowrap">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Actions
                  </span>
                  {!tableMaximized && (
                    <IconButton
                      size="small"
                      onClick={() => setTableMaximized(true)}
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
                  { key: 'poNumber', ph: 'Filter PO no...' },
                  { key: 'date', ph: 'Filter date...' },
                  { key: 'vendorName', ph: 'Filter vendor/GST...' },
                  { key: 'items', ph: 'Filter items...' },
                  { key: '', ph: '' },
                  { key: 'quotationRef', ph: 'Filter ref...' },
                  { key: '', ph: '' },
                ].map((c, idx) => (
                  <th key={idx} className="px-3 py-2 border-r border-slate-200 last:border-r-0">
                    {c.key ? (
                      <input
                        type="text"
                        value={colFilters[c.key] || ''}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, [c.key]: e.target.value }))
                        }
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
                  {searchQuery || Object.values(colFilters).some(Boolean)
                    ? 'No matching Purchase Orders found.'
                    : 'No Purchase Orders created yet. Click "+ Add Purchase Order" to create one.'}
                </td>
              </tr>
            ) : (
              paged.map((order) => (
                <tr key={order.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-900 font-mono text-xs font-bold">
                      {order.poNumber}
                    </span>
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs font-medium text-slate-700">
                    {order.date}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100">
                    <div className="text-xs font-bold text-slate-900">{order.vendorName}</div>
                    {order.vendorGst && (
                      <div className="text-[11px] text-slate-500 font-mono">
                        GST: {order.vendorGst}
                      </div>
                    )}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 text-xs text-slate-700">
                    <span>{order.items?.[0]?.description || '—'}</span>
                    {order.items?.length > 1 && (
                      <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                        +{order.items.length - 1} more
                      </span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 text-right whitespace-nowrap">
                    <div className="text-xs font-bold font-mono text-slate-900">
                      ₹ {Number(order.totalAmount || 0).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                    {Boolean(order.taxAmount && order.taxAmount > 0) && (
                      <div className="text-[10.5px] text-slate-500">
                        Incl. {order.taxPercent || 18}% GST
                      </div>
                    )}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 text-xs text-slate-600 whitespace-nowrap">
                    {order.quotationRef || '—'}
                  </td>

                  <td className="px-3.5 py-3 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onPreview(order)}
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
                        Preview
                      </Button>

                      <Button
                        size="small"
                        onClick={() => onGeneratePdf(order)}
                        sx={{
                          textTransform: 'none',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          px: 1.25,
                          py: 0.35,
                          bgcolor: '#D0EFEF',
                          color: '#0F4C5C',
                          '&:hover': { bgcolor: '#BBE7E6' },
                        }}
                      >
                        PDF
                      </Button>

                      {canEdit && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onEdit(order)}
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
                          onClick={() => setDeleteTarget(order)}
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
          Showing {paged.length} of {sorted.length} purchase orders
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
    <>
      {/* Toolbar (erp-table-controls) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search all fields (PO no, vendor, GST, items, ref)..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
          />
        </div>

        <select
          value={searchColumn}
          onChange={(e) => setSearchColumn(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
        >
          <option value="all">All Columns</option>
          <option value="poNumber">PO Number</option>
          <option value="date">Date</option>
          <option value="vendorName">Vendor</option>
          <option value="vendorGst">Vendor GST</option>
          <option value="items">Items</option>
          <option value="quotationRef">Quotation Ref</option>
        </select>

        <Button
          variant={showColumnFilters ? 'contained' : 'outlined'}
          startIcon={<Filter size={14} />}
          onClick={() => setShowColumnFilters((p) => !p)}
          sx={{
            textTransform: 'none',
            borderRadius: '10px',
            height: 40,
            px: 2,
            fontWeight: 600,
            fontSize: '0.8rem',
            ...(showColumnFilters
              ? { bgcolor: '#0B0F17', color: '#FFFFFF', '&:hover': { bgcolor: '#1E293B' } }
              : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
          }}
        >
          Column Filters
        </Button>
      </div>

      {tableMaximized && (
        <div
          className="fixed inset-0 bg-black/50 z-[1290]"
          onClick={() => setTableMaximized(false)}
        />
      )}
      {renderTableCard()}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#dc2626' }}>
          <AlertTriangle size={20} /> Confirm Delete
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: '#334155' }}>
            Are you sure you want to delete Purchase Order{' '}
            <strong>{deleteTarget?.poNumber}</strong> for{' '}
            <strong>{deleteTarget?.vendorName}</strong>?
          </DialogContentText>
          <Typography variant="caption" sx={{ color: '#dc2626', mt: 1, display: 'block' }}>
            This action permanently removes the record from Firebase.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            variant="contained"
            color="error"
            sx={{ fontWeight: 700 }}
          >
            Delete PO
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
