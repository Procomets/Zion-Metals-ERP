import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Skeleton,
  Chip,
  Snackbar,
  Alert,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Package,
  RefreshCw,
  Search,
  X,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import ExcelJS from 'exceljs';
import EditReceiptDialog from '../components/EditReceiptDialog';
import ExportExcelButton from '../../../components/common/ExportExcelButton';
import {
  fetchMaterialReceipts,
  deleteMaterialReceipt,
} from '../services/warehouse.service';
import type { MaterialReceipt } from '../types/warehouse.types';
import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import { useAuth } from '../../../context/AuthContext';

const fmtDate = (ts: Timestamp | null | undefined) => {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const fmtNum = (v: number | undefined | null, decimals = 1) => {
  if (v === undefined || v === null) return '—';
  return v.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

const fmtMoney = (v: number | undefined | null) => {
  if (v === undefined || v === null || v === 0) return '—';
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

interface ReceiptDetailDialogProps {
  receipt: MaterialReceipt | null;
  onClose: () => void;
}

const ReceiptDetailDialog = ({ receipt, onClose }: ReceiptDetailDialogProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  if (!receipt) return null;
  return (
    <Dialog
      open={!!receipt}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3 } } }}
    >
      <DialogTitle
        sx={{
          fontWeight: 800,
          fontSize: '1.1rem',
          pb: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Eye size={20} style={{ color: '#2563eb' }} />
        Receipt Detail — {receipt.receiptNumber}
      </DialogTitle>
      <DialogContent dividers>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 2,
            mb: 3,
          }}
        >
          {[
            { label: 'Receipt No', value: receipt.receiptNumber },
            {
              label: 'Vendor',
              value:
                receipt.vendorName +
                ((receipt as any).vendorCode ? ` (${(receipt as any).vendorCode})` : '') +
                ((receipt as any).vendorDistrict ? ` - ${(receipt as any).vendorDistrict}` : ''),
            },
            { label: 'Date Received', value: fmtDate(receipt.dateReceived) },
            { label: 'Created By', value: receipt.createdBy },
          ].map((f) => (
            <Box
              key={f.label}
              sx={{
                p: 1.5,
                backgroundColor: '#f8fafc',
                borderRadius: 2,
                border: '1px solid #e2e8f0',
              }}
            >
              <Typography
                sx={{
                  fontSize: '0.65rem',
                  color: '#94a3b8',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: 0.4,
                }}
              >
                {f.label}
              </Typography>
              <Typography
                sx={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', mt: 0.3 }}
              >
                {f.value}
              </Typography>
            </Box>
          ))}
        </Box>

        <Typography
          sx={{
            fontWeight: 800,
            fontSize: '0.8rem',
            color: '#475569',
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            mb: 1.5,
          }}
        >
          Materials Received
        </Typography>

        <Box sx={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 2 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9' }}>
                {[
                  'Material',
                  'Code',
                  'Received (kg)',
                  'Returned (kg)',
                  'Net Intake (kg)',
                  'Cost/Kg (₹)',
                  'Efficiency %',
                  'Remarks',
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '8px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: '#475569',
                      fontSize: '0.7rem',
                      whiteSpace: 'nowrap',
                      textTransform: 'uppercase',
                      letterSpacing: 0.4,
                      borderBottom: '1px solid #e2e8f0',
                    }}
                  >
                    {h === 'Material' || h === 'Code' || h === 'Remarks' ? (
                      <span style={{ textAlign: 'left', display: 'block' }}>{h}</span>
                    ) : (
                      h
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {receipt.materials.map((m, i) => (
                <tr
                  key={i}
                  style={{
                    backgroundColor: i % 2 === 0 ? '#fff' : '#f8fafc',
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <td style={{ padding: '9px 12px', fontWeight: 600, color: '#1e293b' }}>
                    {m.materialName}
                  </td>
                  <td style={{ padding: '9px 12px' }}>
                    <span
                      style={{
                        backgroundColor: '#e0e7ff',
                        color: '#3730a3',
                        padding: '2px 8px',
                        borderRadius: 6,
                        fontWeight: 800,
                        fontSize: '0.68rem',
                      }}
                    >
                      {m.materialCode}
                    </span>
                  </td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 600 }}>
                    {fmtNum(m.receivedWeightKg)}
                  </td>
                  <td
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      color: '#dc2626',
                      fontWeight: 600,
                    }}
                  >
                    {fmtNum(m.returnedWeightKg)}
                  </td>
                  <td
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      color: '#16a34a',
                      fontWeight: 700,
                    }}
                  >
                    {fmtNum(m.netIntakeWeightKg)}
                  </td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 600 }}>
                    {fmtMoney(m.costPerKg)}
                  </td>
                  <td
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: '#7c3aed',
                    }}
                  >
                    {m.efficiencyPercentage}%
                  </td>
                  <td style={{ padding: '9px 12px', color: '#64748b', fontSize: '0.75rem' }}>
                    {m.remarks || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#1e293b' }}>
                <td
                  colSpan={2}
                  style={{
                    padding: '10px 12px',
                    color: '#e2e8f0',
                    fontWeight: 800,
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: 0.4,
                  }}
                >
                  TOTALS
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    textAlign: 'right',
                    color: '#93c5fd',
                    fontWeight: 800,
                  }}
                >
                  {fmtNum(receipt.totalReceivedWeightKg)}
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    textAlign: 'right',
                    color: '#fca5a5',
                    fontWeight: 800,
                  }}
                >
                  {fmtNum(receipt.totalReturnedWeightKg)}
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    textAlign: 'right',
                    color: '#86efac',
                    fontWeight: 800,
                  }}
                >
                  {fmtNum(receipt.totalNetIntakeWeightKg)}
                </td>
                <td colSpan={3}></td>
              </tr>
            </tfoot>
          </table>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
        <Button
          onClick={onClose}
          variant="outlined"
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const VendorHoverPopup = ({ vendor }: { vendor: VendorMaster | undefined }) => {
  if (!vendor) {
    return (
      <Box sx={{ p: 1 }}>
        <Typography sx={{ fontSize: '0.75rem', color: '#64748b' }}>
          Vendor details not found
        </Typography>
      </Box>
    );
  }
  const addr = vendor.companyAddress;
  const fullAddr = [addr?.addressLine1, addr?.city, addr?.state, addr?.pinCode]
    .filter(Boolean)
    .join(', ');
  return (
    <Box sx={{ p: 1.5, minWidth: 260, maxWidth: 340 }}>
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1, mb: 1 }}>
        <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b' }}>
          {vendor.vendorName}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
          <Chip
            label={vendor.vendorCode}
            size="small"
            sx={{ fontSize: '0.65rem', height: 18, bgcolor: '#eff6ff', color: '#2563eb', fontWeight: 700 }}
          />
          <Chip
            label={vendor.vendorCategory}
            size="small"
            sx={{ fontSize: '0.65rem', height: 18, bgcolor: '#f0fdf4', color: '#15803d', fontWeight: 700 }}
          />
          <Chip
            label={vendor.status}
            size="small"
            sx={{
              fontSize: '0.65rem',
              height: 18,
              bgcolor: vendor.status === 'Active' ? '#f0fdf4' : '#fef2f2',
              color: vendor.status === 'Active' ? '#15803d' : '#dc2626',
              fontWeight: 700,
            }}
          />
        </Box>
      </Box>
      {[
        fullAddr && ['Address', fullAddr],
        vendor.contactPersonName && ['Contact', vendor.contactPersonName],
        vendor.contactNumber && ['Phone', vendor.contactNumber],
        vendor.email && ['Email', vendor.email],
        vendor.gstNumber && ['GST', vendor.gstNumber],
        vendor.panNumber && ['PAN', vendor.panNumber],
        vendor.vendorType && ['Type', vendor.vendorType],
      ]
        .filter(Boolean)
        .map(([label, val]: any) => (
          <Box key={label} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
            <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', minWidth: 60 }}>
              {label}:
            </Typography>
            <Typography sx={{ fontSize: '0.7rem', color: '#1e293b', wordBreak: 'break-word' }}>
              {val}
            </Typography>
          </Box>
        ))}
    </Box>
  );
};

const InwardReceiptsPage = ({
  readOnly = false,
  productionManager = false,
}: {
  readOnly?: boolean;
  productionManager?: boolean;
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { canEditModule, canDeleteModule } = useAuth();

  const canEdit = !readOnly && canEditModule('inwardReceipts');
  const canDelete = !readOnly && !productionManager && canDeleteModule('inwardReceipts');

  const [receipts, setReceipts] = useState<MaterialReceipt[]>([]);
  const [vendors, setVendors] = useState<VendorMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptSearch, setReceiptSearch] = useState('');
  const [tableMaximized, setTableMaximized] = useState(false);

  const [viewReceipt, setViewReceipt] = useState<MaterialReceipt | null>(null);
  const [editReceipt, setEditReceipt] = useState<MaterialReceipt | null>(null);
  const [addReceiptOpen, setAddReceiptOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaterialReceipt | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(25);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'dateReceived',
    direction: 'desc',
  });
  const [hoveredReceiptId, setHoveredReceiptId] = useState<string | null>(null);

  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error';
  }>({ open: false, message: '', severity: 'success' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [rec, vList] = await Promise.all([fetchMaterialReceipts(), fetchVendors()]);
      setReceipts(rec);
      setVendors(vList);
    } catch (err) {
      console.error('Inward Receipts load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const processedReceipts = useMemo(() => {
    return receipts.map((r) => {
      const rCode = (r as any).vendorCode || '';
      const rName = r.vendorName || '';
      const matchedVendor = vendors.find((v) => {
        const vCode = v.vendorCode || '';
        const vName = v.vendorName || '';
        return (
          (vCode &&
            (vCode.trim().toUpperCase() === rCode.trim().toUpperCase() ||
              vCode.trim().toUpperCase() === rName.trim().toUpperCase())) ||
          (vName &&
            (vName.trim().toUpperCase() === rCode.trim().toUpperCase() ||
              vName.trim().toUpperCase() === rName.trim().toUpperCase())) ||
          v.id === (r as any).vendorId
        );
      });

      return {
        ...r,
        vendorName: matchedVendor ? matchedVendor.vendorName : r.vendorName || '—',
        vendorCode: matchedVendor ? matchedVendor.vendorCode : rCode || undefined,
        vendorDistrict: matchedVendor?.companyAddress?.district || undefined,
        vendor: matchedVendor,
      };
    });
  }, [receipts, vendors]);

  const filteredReceipts = useMemo(() => {
    let data = processedReceipts.filter((r) => {
      if (!receiptSearch) return true;
      const s = receiptSearch.toLowerCase();
      return (
        r.receiptNumber?.toLowerCase().includes(s) ||
        r.vendorName?.toLowerCase().includes(s) ||
        (r.vendorCode && r.vendorCode.toLowerCase().includes(s)) ||
        r.createdBy?.toLowerCase().includes(s) ||
        r.materials?.some(
          (m) =>
            m.materialName.toLowerCase().includes(s) ||
            m.materialCode.toLowerCase().includes(s)
        )
      );
    });

    data = [...data].sort((a, b) => {
      let aVal: any = (a as any)[sortConfig.key];
      let bVal: any = (b as any)[sortConfig.key];
      if (sortConfig.key === 'dateReceived') {
        aVal = a.dateReceived?.seconds ?? 0;
        bVal = b.dateReceived?.seconds ?? 0;
      }
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return data;
  }, [processedReceipts, receiptSearch, sortConfig]);

  const paginatedReceipts = useMemo(() => {
    const offset = (currentPage - 1) * pageSize;
    return filteredReceipts.slice(offset, offset + pageSize);
  }, [filteredReceipts, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredReceipts.length / pageSize) || 1;

  const requestSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
    setCurrentPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMaterialReceipt(deleteTarget.id);
      setDeleteTarget(null);
      setSnackbar({
        open: true,
        message: `Receipt ${deleteTarget.receiptNumber} deleted and stock adjusted.`,
        severity: 'success',
      });
      await loadData();
    } catch (err) {
      console.error(err);
      setSnackbar({
        open: true,
        message: 'Failed to delete receipt.',
        severity: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportReceiptsExcel = async () => {
    if (filteredReceipts.length === 0) return;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Inward Receipts');

    worksheet.columns = [
      { header: 'SI No', key: 'serialNo', width: 10 },
      { header: 'Receipt No.', key: 'receiptNo', width: 15 },
      { header: 'Vendor', key: 'vendor', width: 25 },
      { header: 'Date Received', key: 'date', width: 15, style: { numFmt: 'dd mmm yyyy' } },
      { header: 'Material Code', key: 'matCode', width: 15 },
      { header: 'QTY (kg)', key: 'qty', width: 15 },
      { header: 'Rate (₹)', key: 'rate', width: 15 },
      { header: 'Amount (₹)', key: 'amount', width: 15 },
      { header: 'Efficiency %', key: 'eff', width: 12 },
      { header: 'Total Received (kg)', key: 'totRec', width: 18 },
      { header: 'Total Returned (kg)', key: 'totRet', width: 18 },
      { header: 'Net Intake (kg)', key: 'netIntake', width: 18 },
      { header: 'Created By', key: 'createdBy', width: 20 },
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFADD8E6' } };
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    let index = 1;
    let sumRec = 0;
    let sumRet = 0;
    let sumNet = 0;

    filteredReceipts.forEach((r) => {
      const activeMs =
        r.materials?.filter((m) => (m.netIntakeWeightKg ?? 0) > 0 || (m.costPerKg ?? 0) > 0) ||
        [];
      const d =
        r.dateReceived instanceof Timestamp
          ? r.dateReceived.toDate()
          : r.dateReceived
            ? new Date(r.dateReceived)
            : null;

      const baseRow = {
        serialNo: index++,
        receiptNo: r.receiptNumber,
        vendor: r.vendorName || '—',
        date: d || null,
        totRec: r.totalReceivedWeightKg || 0,
        totRet: r.totalReturnedWeightKg || 0,
        netIntake: r.totalNetIntakeWeightKg || 0,
        createdBy: r.createdBy || '—',
      };

      sumRec += baseRow.totRec;
      sumRet += baseRow.totRet;
      sumNet += baseRow.netIntake;

      if (activeMs.length === 0) {
        worksheet.addRow(baseRow);
      } else {
        activeMs.forEach((m) => {
          worksheet.addRow({
            ...baseRow,
            matCode: m.materialCode,
            qty: m.netIntakeWeightKg || 0,
            rate: m.costPerKg || 0,
            amount: (m.netIntakeWeightKg || 0) * (m.costPerKg || 0),
            eff: m.efficiencyPercentage || 0,
          });
        });
      }
    });

    const totalRow = worksheet.addRow({
      serialNo: 'Total',
      totRec: sumRec,
      totRet: sumRet,
      netIntake: sumNet,
    });

    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
      if (colNumber > 5) {
        cell.alignment = { horizontal: 'right' };
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Inward Receipts (${new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}).xlsx`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  // KPI metrics
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const receivedTodayCount = receipts.filter((r) => {
    if (!r.dateReceived) return false;
    const d = r.dateReceived.toDate();
    d.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime();
  }).length;
  const totalNetIntake = receipts.reduce((s, r) => s + (r.totalNetIntakeWeightKg || 0), 0);
  const totalReturned = receipts.reduce((s, r) => s + (r.totalReturnedWeightKg || 0), 0);

  return (
    <Box className="space-y-6 text-slate-800 antialiased">
      <style>{`
        .ir-grid-table th,
        .ir-grid-table td {
          border-bottom: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
          border-right: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
        }
        .ir-grid-table th:last-child,
        .ir-grid-table td:last-child {
          border-right: none !important;
        }
      `}</style>

      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Inward Receipts</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Raw material deliveries · Vendor returns · Net warehouse stock additions
          </p>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Tooltip title="Refresh Data">
            <span style={{ display: 'inline-flex' }}>
              <IconButton
                onClick={loadData}
                disabled={loading}
                sx={{
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#fff',
                  borderRadius: 2,
                  '&:hover': { backgroundColor: '#f8fafc' },
                }}
              >
                <RefreshCw
                  size={18}
                  className={loading ? 'animate-spin' : ''}
                  style={{ color: '#64748b' }}
                />
              </IconButton>
            </span>
          </Tooltip>
          <ExportExcelButton onClick={handleExportReceiptsExcel}>Export Excel</ExportExcelButton>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<Plus size={16} />}
              onClick={() => setAddReceiptOpen(true)}
              sx={{
                backgroundColor: '#0B0F17',
                '&:hover': { backgroundColor: '#1E293B' },
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.82rem',
                height: 38,
                px: 2.2,
              }}
            >
              Enter Inward
            </Button>
          )}
        </Box>
      </Box>

      {/* Minimal KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Receipts
          </p>
          <p className="text-2xl font-bold mt-1 text-slate-900">{receipts.length}</p>
          <p className="text-xs text-slate-400 mt-1">All recorded inwards</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Received Today
          </p>
          <p className="text-2xl font-bold mt-1 text-slate-900">{receivedTodayCount}</p>
          <p className="text-xs text-slate-400 mt-1">Deliveries logged today</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Net Intake
          </p>
          <p className="text-2xl font-bold mt-1 text-emerald-700">
            {fmtNum(totalNetIntake, 1)} kg
          </p>
          <p className="text-xs text-slate-400 mt-1">Added to warehouse stock</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Returned
          </p>
          <p className="text-2xl font-bold mt-1 text-rose-600">{fmtNum(totalReturned, 1)} kg</p>
          <p className="text-xs text-slate-400 mt-1">Rejected / returned weight</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={receiptSearch}
            onChange={(e) => {
              setReceiptSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by receipt no, vendor, material..."
            className="w-full h-9 pl-9 pr-3 text-xs rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
          />
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filteredReceipts.length} {filteredReceipts.length === 1 ? 'receipt' : 'receipts'}
        </span>
      </div>

      {/* Maximize Backdrop */}
      {tableMaximized && (
        <Box
          onClick={() => setTableMaximized(false)}
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            bgcolor: 'rgba(0, 0, 0, 0.6)',
            zIndex: 1290,
          }}
        />
      )}

      {/* Gridded Receipts Table */}
      <Box
        sx={{
          border: '1px solid',
          borderColor: isDark ? '#2d3748' : '#e2e8f0',
          borderRadius: 2,
          overflow: 'hidden',
          backgroundColor: isDark ? 'background.paper' : '#fff',
          boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.5)' : '0 1px 4px rgba(0,0,0,0.04)',
          transition: 'all 0.2s ease',
          ...(tableMaximized && {
            position: 'fixed',
            top: '5vh',
            left: '5vw',
            width: '90vw',
            height: '90vh',
            zIndex: 1300,
            borderRadius: 3,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          }),
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            p: 1.5,
            borderBottom: isDark ? '1px solid #2d3748' : '1px solid #e2e8f0',
            bgcolor: isDark ? '#1a2130' : '#f8fafc',
          }}
        >
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: '0.75rem',
              color: isDark ? '#94a3b8' : '#475569',
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            {tableMaximized ? 'Inward Receipts (Expanded View)' : 'Inward Receipts'}
          </Typography>
          <Tooltip title={tableMaximized ? 'Close / Minimize' : 'Maximize Table'}>
            <IconButton
              size="small"
              onClick={() => setTableMaximized(!tableMaximized)}
              sx={{ color: 'text.secondary' }}
            >
              {tableMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ overflowX: 'auto', maxHeight: tableMaximized ? 'calc(90vh - 120px)' : 580 }}>
          <table
            style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}
            className="ir-grid-table"
          >
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0, zIndex: 10 }}>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('siNo')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'center',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  SI No
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('receiptNumber')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    Receipt No
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('vendorName')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                    width: '200px',
                    minWidth: '200px',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    Vendor
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('dateReceived')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    Date Received
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  colSpan={5}
                  style={{
                    padding: '6px 14px',
                    textAlign: 'center',
                    fontWeight: 700,
                    color: '#334155',
                    backgroundColor: '#f1f5f9',
                    fontSize: '0.7rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.8,
                    borderBottom: '1px solid #cbd5e1',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  Materials
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('totalReceivedWeightKg')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span
                    style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}
                  >
                    Total Received (kg)
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('totalReturnedWeightKg')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span
                    style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}
                  >
                    Total Returned (kg)
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('totalNetIntakeWeightKg')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span
                    style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}
                  >
                    Net Intake (kg)
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  onClick={() => requestSort('createdBy')}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    Created By
                    <ArrowUpDown size={10} style={{ opacity: 0.5 }} />
                  </span>
                </th>
                <th
                  rowSpan={2}
                  style={{
                    padding: '10px 14px',
                    textAlign: 'center',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.68rem',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    borderBottom: '1px solid #e2e8f0',
                  }}
                >
                  Actions
                </th>
              </tr>
              <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', top: '34px', zIndex: 10 }}>
                <th
                  style={{
                    padding: '6px 10px',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.62rem',
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    textTransform: 'uppercase',
                  }}
                >
                  Material Code
                </th>
                <th
                  style={{
                    padding: '6px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.62rem',
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    textTransform: 'uppercase',
                  }}
                >
                  QTY(kg)
                </th>
                <th
                  style={{
                    padding: '6px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.62rem',
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    textTransform: 'uppercase',
                  }}
                >
                  Rate
                </th>
                <th
                  style={{
                    padding: '6px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.62rem',
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    textTransform: 'uppercase',
                  }}
                >
                  Amount
                </th>
                <th
                  style={{
                    padding: '6px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#475569',
                    fontSize: '0.62rem',
                    borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0',
                    textTransform: 'uppercase',
                  }}
                >
                  Efficiency %
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 14 }).map((__, j) => (
                      <td key={j} style={{ padding: '10px 14px' }}>
                        <Skeleton height={16} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedReceipts.length === 0 ? (
                <tr>
                  <td colSpan={14} style={{ padding: '48px 0', textAlign: 'center', color: '#94a3b8' }}>
                    <Package size={36} style={{ marginBottom: 8, opacity: 0.4, margin: '0 auto 8px' }} />
                    <div style={{ fontWeight: 600 }}>
                      {receiptSearch
                        ? 'No receipts match your search.'
                        : 'No inward receipts found. Click "Enter Inward" to add one.'}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedReceipts.flatMap((r, idx) => {
                  const isEven = idx % 2 === 0;
                  const activeMs =
                    r.materials?.filter(
                      (m) => (m.netIntakeWeightKg ?? 0) > 0 || (m.costPerKg ?? 0) > 0
                    ) || [];
                  const isHovered = hoveredReceiptId === r.id;

                  if (activeMs.length === 0) {
                    return (
                      <tr
                        key={r.id}
                        style={{
                          backgroundColor: isHovered ? '#f8fafc' : isEven ? '#fff' : '#fcfcfd',
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={() => setHoveredReceiptId(r.id)}
                        onMouseLeave={() => setHoveredReceiptId(null)}
                      >
                        <td
                          style={{
                            padding: '10px 14px',
                            textAlign: 'center',
                            color: '#94a3b8',
                            fontWeight: 700,
                            fontFamily: 'monospace',
                            borderBottom: '1px solid #f1f5f9',
                            borderRight: '1px solid #f1f5f9',
                          }}
                        >
                          {(currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            fontWeight: 700,
                            color: '#0F3D5E',
                            borderBottom: '1px solid #f1f5f9',
                            borderRight: '1px solid #f1f5f9',
                          }}
                        >
                          {r.receiptNumber}
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            borderBottom: '1px solid #f1f5f9',
                            borderRight: '1px solid #f1f5f9',
                          }}
                        >
                          <Tooltip
                            arrow
                            placement="right"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  bgcolor: '#ffffff',
                                  color: '#1e293b',
                                  boxShadow:
                                    '0 10px 30px -5px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
                                  p: 0,
                                  borderRadius: 1.5,
                                  border: '1px solid #e2e8f0',
                                },
                              },
                              arrow: {
                                sx: {
                                  color: '#ffffff',
                                  '&::before': { border: '1px solid #e2e8f0' },
                                },
                              },
                            }}
                            title={<VendorHoverPopup vendor={(r as any).vendor} />}
                          >
                            <Box sx={{ cursor: 'default' }}>
                              <div style={{ fontWeight: 700, color: '#1f2937', fontSize: '0.8rem' }}>
                                {r.vendorName}
                              </div>
                            </Box>
                          </Tooltip>
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            color: '#475569',
                            whiteSpace: 'nowrap',
                            borderBottom: '1px solid #f1f5f9',
                            borderRight: '1px solid #f1f5f9',
                          }}
                        >
                          {fmtDate(r.dateReceived)}
                        </td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'center' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right' }}>—</td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>
                          {fmtNum(r.totalReceivedWeightKg)}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, color: '#dc2626' }}>
                          {fmtNum(r.totalReturnedWeightKg)}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                          {fmtNum(r.totalNetIntakeWeightKg)}
                        </td>
                        <td style={{ padding: '10px 14px', color: '#64748b', fontWeight: 500 }}>
                          {r.createdBy}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewReceipt(r)}
                              className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              View
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(r)}
                                className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return activeMs.map((m, mi) => {
                    const isFirst = mi === 0;
                    return (
                      <tr
                        key={`${r.id}-${mi}`}
                        style={{
                          backgroundColor: isHovered ? '#f8fafc' : isEven ? '#fff' : '#fcfcfd',
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={() => setHoveredReceiptId(r.id)}
                        onMouseLeave={() => setHoveredReceiptId(null)}
                      >
                        {isFirst && (
                          <>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                textAlign: 'center',
                                color: '#94a3b8',
                                fontWeight: 700,
                                fontFamily: 'monospace',
                                verticalAlign: 'middle',
                              }}
                            >
                              {(currentPage - 1) * pageSize + idx + 1}
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                fontWeight: 700,
                                color: '#0F3D5E',
                                verticalAlign: 'middle',
                              }}
                            >
                              {r.receiptNumber}
                            </td>
                            <td rowSpan={activeMs.length} style={{ padding: '10px 14px', verticalAlign: 'middle' }}>
                              <Tooltip
                                arrow
                                placement="right"
                                slotProps={{
                                  tooltip: {
                                    sx: {
                                      bgcolor: '#ffffff',
                                      color: '#1e293b',
                                      boxShadow:
                                        '0 10px 30px -5px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
                                      p: 0,
                                      borderRadius: 1.5,
                                      border: '1px solid #e2e8f0',
                                    },
                                  },
                                  arrow: {
                                    sx: {
                                      color: '#ffffff',
                                      '&::before': { border: '1px solid #e2e8f0' },
                                    },
                                  },
                                }}
                                title={<VendorHoverPopup vendor={(r as any).vendor} />}
                              >
                                <Box sx={{ cursor: 'default' }}>
                                  <div style={{ fontWeight: 700, color: '#1f2937', fontSize: '0.8rem' }}>
                                    {r.vendorName}
                                  </div>
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: '6px',
                                      fontSize: '0.68rem',
                                      color: '#4b5563',
                                      marginTop: '4px',
                                      fontWeight: 600,
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    {(r as any).vendorCode && (
                                      <span
                                        style={{
                                          backgroundColor: '#f3f4f6',
                                          padding: '1px 5px',
                                          borderRadius: '4px',
                                        }}
                                      >
                                        {(r as any).vendorCode}
                                      </span>
                                    )}
                                    {(r as any).vendorDistrict && (
                                      <span
                                        style={{
                                          backgroundColor: '#f0fdf4',
                                          color: '#166534',
                                          padding: '1px 5px',
                                          borderRadius: '4px',
                                          border: '1px solid #bbf7d0',
                                        }}
                                      >
                                        {(r as any).vendorDistrict}
                                      </span>
                                    )}
                                  </div>
                                </Box>
                              </Tooltip>
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                color: '#475569',
                                whiteSpace: 'nowrap',
                                verticalAlign: 'middle',
                              }}
                            >
                              {fmtDate(r.dateReceived)}
                            </td>
                          </>
                        )}

                        <td style={{ padding: '10px 14px', verticalAlign: 'middle' }}>
                          <span
                            style={{
                              backgroundColor: '#f1f5f9',
                              color: '#0f172a',
                              border: '1px solid #e2e8f0',
                              padding: '2px 7px',
                              borderRadius: 6,
                              fontWeight: 700,
                              fontSize: '0.62rem',
                            }}
                          >
                            {m.materialCode}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            textAlign: 'right',
                            fontFamily: 'monospace',
                            color: '#475569',
                            fontWeight: 600,
                            verticalAlign: 'middle',
                          }}
                        >
                          {m.netIntakeWeightKg ? fmtNum(m.netIntakeWeightKg) : '—'}
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            textAlign: 'right',
                            fontFamily: 'monospace',
                            color: '#475569',
                            fontWeight: 600,
                            verticalAlign: 'middle',
                          }}
                        >
                          {m.costPerKg ? fmtNum(m.costPerKg, 0) : '—'}
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            textAlign: 'right',
                            fontFamily: 'monospace',
                            color: '#0f172a',
                            fontWeight: 700,
                            verticalAlign: 'middle',
                          }}
                        >
                          {m.netIntakeWeightKg && m.costPerKg
                            ? fmtNum(m.netIntakeWeightKg * m.costPerKg, 0)
                            : '—'}
                        </td>
                        <td
                          style={{
                            padding: '10px 14px',
                            textAlign: 'right',
                            fontFamily: 'monospace',
                            color: '#7c3aed',
                            fontWeight: 700,
                            verticalAlign: 'middle',
                          }}
                        >
                          {m.efficiencyPercentage ? `${m.efficiencyPercentage}%` : '—'}
                        </td>

                        {isFirst && (
                          <>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                textAlign: 'right',
                                fontFamily: 'monospace',
                                fontWeight: 600,
                                color: '#1e293b',
                                verticalAlign: 'middle',
                              }}
                            >
                              {fmtNum(r.totalReceivedWeightKg)}
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                textAlign: 'right',
                                fontFamily: 'monospace',
                                fontWeight: 600,
                                color: '#dc2626',
                                verticalAlign: 'middle',
                              }}
                            >
                              {fmtNum(r.totalReturnedWeightKg)}
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                textAlign: 'right',
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                color: '#16a34a',
                                verticalAlign: 'middle',
                              }}
                            >
                              {fmtNum(r.totalNetIntakeWeightKg)}
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{
                                padding: '10px 14px',
                                color: '#64748b',
                                fontWeight: 500,
                                verticalAlign: 'middle',
                              }}
                            >
                              {r.createdBy}
                            </td>
                            <td
                              rowSpan={activeMs.length}
                              style={{ padding: '10px 14px', textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewReceipt(r)}
                                  className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  View
                                </button>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setEditReceipt(r)}
                                    className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(r)}
                                    className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
          </table>
        </Box>

        {/* Pagination */}
        <Box
          sx={{
            borderTop: '1px solid #e2e8f0',
            px: 3,
            py: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Typography sx={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>
            Showing {filteredReceipts.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filteredReceipts.length)} of {filteredReceipts.length}{' '}
            receipts
          </Typography>
          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
            <IconButton
              size="small"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              sx={{ border: '1px solid #e2e8f0', borderRadius: 1.5, backgroundColor: '#fff' }}
            >
              <ChevronLeft size={15} />
            </IconButton>
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  border: '1px solid',
                  borderColor: currentPage === i + 1 ? '#0B0F17' : '#e2e8f0',
                  backgroundColor: currentPage === i + 1 ? '#0B0F17' : '#fff',
                  color: currentPage === i + 1 ? '#fff' : '#64748b',
                  cursor: 'pointer',
                }}
              >
                {i + 1}
              </button>
            ))}
            <IconButton
              size="small"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              sx={{ border: '1px solid #e2e8f0', borderRadius: 1.5, backgroundColor: '#fff' }}
            >
              <ChevronRight size={15} />
            </IconButton>
          </Box>
        </Box>
      </Box>

      {/* Detail Dialog */}
      <ReceiptDetailDialog receipt={viewReceipt} onClose={() => setViewReceipt(null)} />

      {/* Enter / Edit Inward Receipt Dialog */}
      <EditReceiptDialog
        open={!!editReceipt || addReceiptOpen}
        onClose={() => {
          setEditReceipt(null);
          setAddReceiptOpen(false);
        }}
        receipt={editReceipt}
        onSave={(msg) => {
          if (msg) {
            setSnackbar({ open: true, message: msg, severity: 'success' });
          }
          void loadData();
        }}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        fullScreen={isMobile}
        slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3 } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
          <X style={{ color: '#dc2626' }} size={20} /> Delete Receipt
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.875rem', color: '#475569' }}>
            Are you sure you want to delete receipt{' '}
            <strong style={{ color: '#1e293b' }}>{deleteTarget?.receiptNumber}</strong> from{' '}
            <strong style={{ color: '#1e293b' }}>{deleteTarget?.vendorName}</strong>? This action
            cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            variant="outlined"
            disabled={deleting}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleDelete}
            variant="contained"
            disabled={deleting}
            sx={{
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 700,
              backgroundColor: '#dc2626',
              '&:hover': { backgroundColor: '#b91c1c' },
            }}
          >
            {deleting ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: '100%',
            fontWeight: 600,
            ...(snackbar.severity === 'success'
              ? { bgcolor: '#16A34A', color: '#FFFFFF' }
              : { bgcolor: '#DC2626', color: '#FFFFFF' }),
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default InwardReceiptsPage;
