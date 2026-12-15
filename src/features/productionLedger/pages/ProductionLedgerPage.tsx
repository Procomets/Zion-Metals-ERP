import { useState, useEffect, useMemo } from 'react';
import {
  Button,
  IconButton,
  Tooltip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Skeleton,
  Box,
  Typography,
  Snackbar,
  Alert,
} from '@mui/material';
import {
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Lock,
  X,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import ExcelJS from 'exceljs';
import {
  fetchProductionLedger,
  addProductionEntry,
  updateProductionEntry,
  deleteProductionEntry,
} from '../services/productionLedger.service';
import {
  generateNextProductionId,
  type ProductionLedgerEntry,
  type ProductionLedgerFormData,
} from '../types/productionLedger.types';
import { useMaterials } from '../../../context/MaterialContext';
import { useAuth } from '../../../context/AuthContext';
import ProductionEntryDialog from '../components/ProductionEntryDialog';
import { fetchFinishedGoods } from '../../finishedGoods/services/finishedGoods.service';
import { subscribeToLockStatus } from '../../../services/settings.service';
import ExportExcelButton from '../../../components/common/ExportExcelButton';

type SearchColumn =
  | 'all'
  | 'productionId'
  | 'heatNo'
  | 'alloyType'
  | 'furnaceNo'
  | 'operatorName'
  | 'shift';

const fmtDate = (ts: Timestamp | undefined) => {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const effBadgeClass = (eff: number, efficiencyStatus?: string) => {
  if (efficiencyStatus?.toLowerCase() === 'good' || eff >= 90) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (eff >= 75) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
};

const ProductionLedgerPage = () => {
  const { getByModule, loading: materialsLoading } = useMaterials();
  const { canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('productionLedger');
  const canDelete = canDeleteModule('productionLedger');
  const productionMaterials = getByModule('production');

  const [entries, setEntries] = useState<ProductionLedgerEntry[]>([]);
  const [approvedHeats, setApprovedHeats] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [tableMaximized, setTableMaximized] = useState(false);
  const [editEntry, setEditEntry] = useState<ProductionLedgerEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductionLedgerEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isLocked, setIsLocked] = useState(true);

  // Search, inline column filters & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<SearchColumn>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [colFilters, setColFilters] = useState({
    productionId: '',
    heatNo: '',
    alloyType: '',
    furnaceNo: '',
    operatorName: '',
    shift: '',
  });

  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterAlloyType, setFilterAlloyType] = useState('');
  const [filterEmployee, setFilterEmployee] = useState('');
  const [filterRole, setFilterRole] = useState('');

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<string>('serialNo');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error';
  }>({ open: false, message: '', severity: 'success' });

  const isTableLoading = loading || materialsLoading;

  const alloyTypes = useMemo(
    () => Array.from(new Set(entries.map((e) => e.alloyType).filter(Boolean))).sort(),
    [entries]
  );

  const employees = useMemo(
    () =>
      Array.from(
        new Set(entries.map((e) => e.employeeName || e.supervisorName).filter(Boolean))
      ).sort(),
    [entries]
  );

  const roles = useMemo(
    () => Array.from(new Set(entries.map((e) => e.role).filter(Boolean))).sort(),
    [entries]
  );

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchProductionLedger();
      setEntries(data);
      const fgData = await fetchFinishedGoods();
      const approved = new Set(
        fgData.filter((fg) => fg.manuallyApproved === true).map((fg) => fg.heatNo)
      );
      setApprovedHeats(approved);
    } catch (err) {
      console.error('Failed to load production data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const unsubscribe = subscribeToLockStatus((status) => {
      setIsLocked(status);
    });
    return () => unsubscribe();
  }, []);

  const getShiftLabel = (e: ProductionLedgerEntry) =>
    e.shiftStartTime
      ? `${e.shiftStartTime} ${e.shiftStartPeriod} - ${e.shiftEndTime} ${e.shiftEndPeriod}`
      : '';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return entries.filter((e) => {
      const productionId = (
        e.productionId ||
        (e.serialNo ? `PRD-${String(e.serialNo).padStart(3, '0')}` : '')
      ).toLowerCase();
      const heatNo = (e.heatNo || '').toLowerCase();
      const alloyType = (e.alloyType || '').toLowerCase();
      const furnaceNo = (e.furnaceNo || '').toLowerCase();
      const operatorName = (e.operatorName || '').toLowerCase();
      const shift = getShiftLabel(e).toLowerCase();

      // Global search
      if (q) {
        if (searchColumn === 'productionId' && !productionId.includes(q)) return false;
        else if (searchColumn === 'heatNo' && !heatNo.includes(q)) return false;
        else if (searchColumn === 'alloyType' && !alloyType.includes(q)) return false;
        else if (searchColumn === 'furnaceNo' && !furnaceNo.includes(q)) return false;
        else if (searchColumn === 'operatorName' && !operatorName.includes(q)) return false;
        else if (searchColumn === 'shift' && !shift.includes(q)) return false;
        else if (
          searchColumn === 'all' &&
          !productionId.includes(q) &&
          !heatNo.includes(q) &&
          !alloyType.includes(q) &&
          !furnaceNo.includes(q) &&
          !operatorName.includes(q) &&
          !shift.includes(q)
        ) {
          return false;
        }
      }

      // Inline column filters
      if (colFilters.productionId && !productionId.includes(colFilters.productionId.toLowerCase()))
        return false;
      if (colFilters.heatNo && !heatNo.includes(colFilters.heatNo.toLowerCase())) return false;
      if (colFilters.alloyType && !alloyType.includes(colFilters.alloyType.toLowerCase()))
        return false;
      if (colFilters.furnaceNo && !furnaceNo.includes(colFilters.furnaceNo.toLowerCase()))
        return false;
      if (
        colFilters.operatorName &&
        !operatorName.includes(colFilters.operatorName.toLowerCase())
      ) {
        return false;
      }
      if (colFilters.shift && !shift.includes(colFilters.shift.toLowerCase())) return false;

      // Advanced date & dropdown filters
      if (e.date) {
        const itemDate = e.date.toDate();
        itemDate.setHours(0, 0, 0, 0);

        if (filterStartDate) {
          const start = new Date(filterStartDate);
          start.setHours(0, 0, 0, 0);
          if (itemDate < start) return false;
        }
        if (filterEndDate) {
          const end = new Date(filterEndDate);
          end.setHours(0, 0, 0, 0);
          if (itemDate > end) return false;
        }
      } else if (filterStartDate || filterEndDate) {
        return false;
      }

      if (filterAlloyType && e.alloyType !== filterAlloyType) return false;
      if (filterEmployee && (e.employeeName || e.supervisorName || '') !== filterEmployee)
        return false;
      if (filterRole && (e.role || '') !== filterRole) return false;

      return true;
    });
  }, [
    entries,
    searchQuery,
    searchColumn,
    colFilters,
    filterStartDate,
    filterEndDate,
    filterAlloyType,
    filterEmployee,
    filterRole,
  ]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      let av: any;
      let bv: any;

      if (sortKey.startsWith('material_')) {
        const code = sortKey.replace('material_', '');
        const matA = a.materials?.find(
          (m) => m.materialCode === code || m.materialId === code
        );
        const matB = b.materials?.find(
          (m) => m.materialCode === code || m.materialId === code
        );
        av = matA ? matA.weightKg : 0;
        bv = matB ? matB.weightKg : 0;
      } else if (sortKey === 'date') {
        av = a.date instanceof Timestamp ? a.date.seconds : 0;
        bv = b.date instanceof Timestamp ? b.date.seconds : 0;
      } else if (sortKey === 'efficiency') {
        av = a.actualEfficiencyPercentage ?? a.efficiencyPercentage ?? 0;
        bv = b.actualEfficiencyPercentage ?? b.efficiencyPercentage ?? 0;
      } else if (sortKey === 'pieces') {
        av = a.noOfPieces ?? a.totalPieces ?? 0;
        bv = b.noOfPieces ?? b.totalPieces ?? 0;
      } else {
        av = (a as any)[sortKey];
        bv = (b as any)[sortKey];
      }

      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    searchColumn,
    colFilters,
    filterStartDate,
    filterEndDate,
    filterAlloyType,
    filterEmployee,
    filterRole,
    pageSize,
  ]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleSave = async (form: ProductionLedgerFormData) => {
    if (isLocked && approvedHeats.has(form.heatNo.trim())) {
      setSnackbar({
        open: true,
        message: `Heat ${form.heatNo} is already approved to Finished Goods and cannot be modified.`,
        severity: 'error',
      });
      return;
    }
    if (editEntry) {
      await updateProductionEntry(editEntry.id, form);
      setSnackbar({
        open: true,
        message: `Production Entry (${form.productionId || editEntry.heatNo}) updated successfully.`,
        severity: 'success',
      });
    } else {
      const nextSerial =
        entries.length > 0 ? Math.max(...entries.map((e) => e.serialNo)) + 1 : 1;
      await addProductionEntry(form, nextSerial);
      setSnackbar({
        open: true,
        message: `Production Entry (${form.productionId || form.heatNo}) submitted successfully.`,
        severity: 'success',
      });
    }
    await load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (isLocked && approvedHeats.has(deleteTarget.heatNo)) {
      alert(`Heat ${deleteTarget.heatNo} is already approved to Finished Goods and cannot be deleted.`);
      return;
    }
    setDeleting(true);
    try {
      await deleteProductionEntry(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } finally {
      setDeleting(false);
    }
  };

  const totals = useMemo(() => {
    const result = {
      materials: {} as Record<string, number>,
      totalInput: 0,
      goodIngots: 0,
      badIngotsKg: 0,
      pieces: 0,
      averageEfficiency: 0,
    };

    sorted.forEach((row) => {
      productionMaterials.forEach((f) => {
        const matEntry = row.materials?.find(
          (m) =>
            m.materialId === f.materialId ||
            m.materialId === f.id ||
            m.materialCode === f.materialCode
        );
        if (matEntry) {
          result.materials[f.id] = (result.materials[f.id] || 0) + matEntry.weightKg;
        }
      });
      result.totalInput += row.totalInput || 0;
      result.goodIngots += row.goodIngots || 0;
      result.badIngotsKg += row.badIngotsKg || 0;
      result.pieces += row.noOfPieces !== undefined ? row.noOfPieces : row.totalPieces || 0;
      result.averageEfficiency += row.actualEfficiencyPercentage ?? row.efficiencyPercentage ?? 0;
    });

    result.averageEfficiency =
      sorted.length > 0 ? result.averageEfficiency / sorted.length : 0;

    return result;
  }, [sorted, productionMaterials]);

  const handleExport = async () => {
    if (sorted.length === 0) return;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Production Ledger');

    worksheet.columns = [
      { header: 'SI No', key: 'serialNo', width: 10 },
      { header: 'Production ID', key: 'productionId', width: 15 },
      { header: 'Heat No', key: 'heatNo', width: 15 },
      { header: 'Date', key: 'date', width: 15, style: { numFmt: 'dd mmm yyyy' } },
      { header: 'Alloy Type', key: 'alloyType', width: 15 },
      { header: 'Furnace No', key: 'furnaceNo', width: 12 },
      { header: 'Operator', key: 'operatorName', width: 20 },
      { header: 'Shift', key: 'shift', width: 25 },
      ...productionMaterials.map((f) => ({
        header: f.materialCode,
        key: f.materialCode,
        width: 15,
      })),
      { header: 'Total Input', key: 'totalInput', width: 15 },
      { header: 'Good Ingots', key: 'goodIngots', width: 15 },
      { header: 'Bad Ingots (Kg)', key: 'badIngotsKg', width: 15 },
      { header: 'Pieces', key: 'pieces', width: 10 },
      { header: 'Actual Eff. %', key: 'efficiency', width: 15 },
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFADD8E6' } };
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    sorted.forEach((row, idx) => {
      const rowData: any = {
        serialNo: idx + 1,
        productionId:
          row.productionId ||
          (row.serialNo ? `PRD-${String(row.serialNo).padStart(3, '0')}` : '—'),
        heatNo: row.heatNo,
        date: row.date
          ? row.date instanceof Timestamp
            ? row.date.toDate()
            : new Date(row.date)
          : null,
        alloyType: row.alloyType,
        furnaceNo: row.furnaceNo || '—',
        operatorName: row.operatorName || '—',
        shift: getShiftLabel(row) || '—',
        totalInput: row.totalInput || 0,
        goodIngots: row.goodIngots || 0,
        badIngotsKg: row.badIngotsKg || 0,
        pieces: row.noOfPieces !== undefined ? row.noOfPieces : row.totalPieces || 0,
        efficiency: row.actualEfficiencyPercentage ?? row.efficiencyPercentage ?? 0,
      };
      productionMaterials.forEach((f) => {
        const matEntry = row.materials?.find(
          (m) =>
            m.materialId === f.materialId ||
            m.materialId === f.id ||
            m.materialCode === f.materialCode
        );
        rowData[f.materialCode] = matEntry ? matEntry.weightKg : 0;
      });
      worksheet.addRow(rowData);
    });

    const totalRowData: any = {
      serialNo: 'Total',
      totalInput: totals.totalInput,
      goodIngots: totals.goodIngots,
      badIngotsKg: totals.badIngotsKg,
      pieces: totals.pieces,
      efficiency: totals.averageEfficiency,
    };
    productionMaterials.forEach((f) => {
      totalRowData[f.materialCode] = totals.materials[f.id] || 0;
    });
    const totalRow = worksheet.addRow(totalRowData);
    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
      if (colNumber > 8) cell.alignment = { horizontal: 'right' };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Production Ledger.xlsx';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const SortHeader = ({
    label,
    colKey,
    alignRight = false,
    tooltip,
    stickyClass = '',
  }: {
    label: string;
    colKey: string;
    alignRight?: boolean;
    tooltip?: string;
    stickyClass?: string;
  }) => {
    const isActive = sortKey === colKey;
    return (
      <th
        onClick={() => handleSort(colKey)}
        className={`px-3.5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 cursor-pointer hover:bg-slate-100 select-none whitespace-nowrap border-b border-slate-200 border-r border-slate-200 last:border-r-0 ${alignRight ? 'text-right' : 'text-left'
          } ${stickyClass}`}
      >
        <div
          className={`flex items-center gap-1.5 ${alignRight ? 'justify-end' : 'justify-between'
            }`}
        >
          {tooltip ? (
            <Tooltip title={tooltip} arrow>
              <span>{label}</span>
            </Tooltip>
          ) : (
            <span>{label}</span>
          )}
          <span className="inline-flex items-center -space-x-0.5 flex-shrink-0">
            <ArrowUp
              size={11}
              className={isActive && sortDir === 'asc' ? 'text-slate-900' : 'text-slate-300'}
            />
            <ArrowDown
              size={11}
              className={isActive && sortDir === 'desc' ? 'text-slate-900' : 'text-slate-300'}
            />
          </span>
        </div>
      </th>
    );
  };

  const totalCols = 8 + productionMaterials.length + 6;
  const nextProductionId = useMemo(() => generateNextProductionId(entries), [entries]);

  return (
    <div className="max-w-full">
      {/* ── Page Header ── */}
      <div className="mb-5">
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Production Ledger</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Digital register for all production heats and raw material inputs
        </p>
      </div>

      {/* ── Toolbar Card ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all fields (Production ID, Heat No, Alloy Type, Furnace, Operator, Shift)..."
              className="w-full h-10 pl-10 pr-4 text-[13px] rounded-[10px] border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as SearchColumn)}
            className="h-10 px-3 text-[13px] font-medium rounded-[10px] border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="all">All Columns</option>
            <option value="productionId">Production ID</option>
            <option value="heatNo">Heat No</option>
            <option value="alloyType">Alloy Type</option>
            <option value="furnaceNo">Furnace No</option>
            <option value="operatorName">Operator</option>
            <option value="shift">Shift</option>
          </select>

          <div className="flex flex-wrap items-center gap-2.5 lg:ml-auto">
            <Button
              variant={showColumnFilters ? 'contained' : 'outlined'}
              startIcon={<SlidersHorizontal size={14} />}
              onClick={() => setShowColumnFilters((p) => !p)}
              sx={{
                height: 40,
                px: 2,
                fontSize: '0.8rem',
                ...(showColumnFilters
                  ? { bgcolor: '#0B0F17', color: '#FFFFFF', '&:hover': { bgcolor: '#1E293B' } }
                  : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
              }}
            >
              Column Filters
            </Button>

            <Button
              variant={showAdvanced ? 'contained' : 'outlined'}
              startIcon={<Filter size={14} />}
              onClick={() => setShowAdvanced((p) => !p)}
              sx={{
                height: 40,
                px: 2,
                fontSize: '0.8rem',
                ...(showAdvanced
                  ? { bgcolor: '#0B0F17', color: '#FFFFFF', '&:hover': { bgcolor: '#1E293B' } }
                  : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
              }}
            >
              Advanced
            </Button>

            <ExportExcelButton
              onClick={handleExport}
              disabled={sorted.length === 0}
              sx={{ height: 40, px: 2, fontSize: '0.8rem' }}
            />

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setEditEntry(null);
                  setDialogOpen(true);
                }}
                sx={{ height: 40, px: 2.25, fontSize: '0.8rem' }}
              >
                Add Entry
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              title="Start Date"
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            />
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              title="End Date"
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            />

            <select
              value={filterAlloyType}
              onChange={(e) => setFilterAlloyType(e.target.value)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="">All Alloy Types</option>
              {alloyTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={filterEmployee}
              onChange={(e) => setFilterEmployee(e.target.value)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp} value={emp}>
                  {emp}
                </option>
              ))}
            </select>

            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {(filterStartDate ||
              filterEndDate ||
              filterAlloyType ||
              filterEmployee ||
              filterRole ||
              searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setFilterAlloyType('');
                    setFilterEmployee('');
                    setFilterRole('');
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
                >
                  Reset filters
                </button>
              )}
          </div>
        )}
      </div>

      {tableMaximized && (
        <div
          onClick={() => setTableMaximized(false)}
          className="fixed inset-0 bg-black/50 z-[1290]"
        />
      )}

      {/* ── Table Card ── */}
      <div
        className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden"
        style={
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
            }
            : undefined
        }
      >
        {tableMaximized && (
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-white flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[15px] font-bold text-slate-900">Production Ledger</h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                {sorted.length} Heats
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outlined"
                size="small"
                startIcon={<Minimize2 size={13} />}
                onClick={() => setTableMaximized(false)}
                sx={{ height: 32, px: 1.5, fontSize: '0.75rem' }}
              >
                Restore View
              </Button>
              <IconButton
                size="small"
                onClick={() => setTableMaximized(false)}
                sx={{ color: '#64748B' }}
              >
                <X size={16} />
              </IconButton>
            </div>
          </div>
        )}

        <div className="overflow-x-auto flex-1">
          <table className="min-w-full border-collapse">
            <thead className="bg-slate-50/80">
              <tr>
                <SortHeader label="SI No" colKey="serialNo" stickyClass="sticky left-0 z-30 bg-slate-50 w-[64px] min-w-[64px]" />
                <SortHeader label="Production ID" colKey="productionId" stickyClass="sticky left-[64px] z-30 bg-slate-50 w-[126px] min-w-[126px]" />
                <SortHeader label="Heat No" colKey="heatNo" stickyClass="sticky left-[190px] z-30 bg-slate-50 w-[120px] min-w-[120px]" />
                <SortHeader label="Date" colKey="date" stickyClass="sticky left-[310px] z-30 bg-slate-50 w-[120px] min-w-[120px] shadow-[2px_0_5px_rgba(15,23,42,0.05)]" />
                <SortHeader label="Alloy Type" colKey="alloyType" />
                <SortHeader label="Furnace" colKey="furnaceNo" />
                <SortHeader label="Operator" colKey="operatorName" />
                <SortHeader label="Shift" colKey="shiftStartTime" />

                {productionMaterials.map((f) => (
                  <SortHeader
                    key={f.id}
                    label={f.materialCode}
                    colKey={`material_${f.materialCode}`}
                    alignRight
                    tooltip={f.materialName}
                  />
                ))}

                <SortHeader label="Input" colKey="totalInput" alignRight />
                <SortHeader label="Good Ingots" colKey="goodIngots" alignRight />
                <SortHeader label="Bad Ingots" colKey="badIngotsKg" alignRight />
                <SortHeader label="Pieces" colKey="pieces" alignRight />
                <SortHeader label="Eff. %" colKey="efficiency" alignRight />

                <th className="px-3.5 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 whitespace-nowrap">
                  <div className="flex items-center justify-between gap-2">
                    <span>Actions</span>
                    <Tooltip title={tableMaximized ? 'Minimize' : 'Expand Table'}>
                      <IconButton
                        size="small"
                        onClick={() => setTableMaximized((p) => !p)}
                        sx={{
                          width: 26,
                          height: 26,
                          border: '1px solid #E2E8F0',
                          bgcolor: '#FFFFFF',
                          color: '#475569',
                        }}
                      >
                        {tableMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                      </IconButton>
                    </Tooltip>
                  </div>
                </th>
              </tr>

              {showColumnFilters && (
                <tr className="bg-white border-b border-slate-200">
                  <th className="px-2.5 py-2 border-r border-slate-200 sticky left-0 z-30 bg-white w-[64px] min-w-[64px]" />
                  <th className="px-2.5 py-2 border-r border-slate-200 sticky left-[64px] z-30 bg-white w-[126px] min-w-[126px]">
                    <input
                      type="text"
                      value={colFilters.productionId}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, productionId: e.target.value }))
                      }
                      placeholder="Filter ID..."
                      className="w-full min-w-[85px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-2.5 py-2 border-r border-slate-200 sticky left-[190px] z-30 bg-white w-[120px] min-w-[120px]">
                    <input
                      type="text"
                      value={colFilters.heatNo}
                      onChange={(e) => setColFilters((p) => ({ ...p, heatNo: e.target.value }))}
                      placeholder="Filter heat..."
                      className="w-full min-w-[90px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-2.5 py-2 border-r border-slate-200 sticky left-[310px] z-30 bg-white w-[120px] min-w-[120px] shadow-[2px_0_5px_rgba(15,23,42,0.05)]" />
                  <th className="px-2.5 py-2 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters.alloyType}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, alloyType: e.target.value }))
                      }
                      placeholder="Filter alloy..."
                      className="w-full min-w-[85px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-2.5 py-2 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters.furnaceNo}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, furnaceNo: e.target.value }))
                      }
                      placeholder="Filter furnace..."
                      className="w-full min-w-[85px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-2.5 py-2 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters.operatorName}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, operatorName: e.target.value }))
                      }
                      placeholder="Filter operator..."
                      className="w-full min-w-[100px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-2.5 py-2 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters.shift}
                      onChange={(e) => setColFilters((p) => ({ ...p, shift: e.target.value }))}
                      placeholder="Filter shift..."
                      className="w-full min-w-[90px] h-8 px-2 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  {Array.from({ length: productionMaterials.length + 6 }).map((_, idx) => (
                    <th key={idx} className="px-2.5 py-2 border-r border-slate-200 last:border-r-0" />
                  ))}
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-200 bg-white">
              {isTableLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: totalCols }).map((__, j) => (
                      <td key={j} className="px-3.5 py-3">
                        <Skeleton height={16} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="px-4 py-12 text-center text-sm text-slate-400">
                    No production entries found. Click &ldquo;+ Add Entry&rdquo; to record a heat.
                  </td>
                </tr>
              ) : (
                paginated.map((row, idx) => {
                  const effVal = row.actualEfficiencyPercentage ?? row.efficiencyPercentage ?? 0;
                  const piecesVal =
                    row.noOfPieces !== undefined ? row.noOfPieces : row.totalPieces;
                  const isApprovedLocked = isLocked && approvedHeats.has(row.heatNo);

                  const prodId =
                    row.productionId ||
                    (row.serialNo ? `PRD-${String(row.serialNo).padStart(3, '0')}` : '—');

                  return (
                    <tr key={row.id} className="group hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-3 whitespace-nowrap text-xs font-semibold text-slate-400 border-r border-slate-200 sticky left-0 z-20 bg-white group-hover:bg-slate-50 w-[64px] min-w-[64px]">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono text-[12px] font-bold text-slate-800 border-r border-slate-200 sticky left-[64px] z-20 bg-white group-hover:bg-slate-50 w-[126px] min-w-[126px]">
                        {prodId}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono text-[12.5px] font-bold text-[#0F3D5E] border-r border-slate-200 sticky left-[190px] z-20 bg-white group-hover:bg-slate-50 w-[120px] min-w-[120px]">
                        {row.heatNo}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-xs text-slate-600 border-r border-slate-200 sticky left-[310px] z-20 bg-white group-hover:bg-slate-50 w-[120px] min-w-[120px] shadow-[2px_0_5px_rgba(15,23,42,0.05)]">
                        {fmtDate(row.date)}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap border-r border-slate-200">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-slate-100 text-slate-800">
                          {row.alloyType}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-xs font-medium text-slate-700 border-r border-slate-200">
                        {row.furnaceNo || '—'}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-xs text-slate-700 border-r border-slate-200">
                        {row.operatorName || '—'}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[11.5px] text-slate-500 border-r border-slate-200">
                        {getShiftLabel(row) || '—'}
                      </td>

                      {productionMaterials.map((f) => {
                        const matEntry = row.materials?.find(
                          (m) =>
                            m.materialId === f.materialId ||
                            m.materialId === f.id ||
                            m.materialCode === f.materialCode
                        );
                        const val = matEntry ? matEntry.weightKg : 0;
                        return (
                          <td
                            key={f.id}
                            className="px-3.5 py-3 whitespace-nowrap text-right text-xs text-slate-700 border-r border-slate-200"
                          >
                            {val > 0 ? val.toLocaleString() : <span className="text-slate-300">—</span>}
                          </td>
                        );
                      })}

                      <td className="px-3.5 py-3 whitespace-nowrap text-right text-xs font-bold text-slate-900 border-r border-slate-200">
                        {row.totalInput.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-right text-xs font-bold text-emerald-700 border-r border-slate-200">
                        {row.goodIngots.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-right text-xs font-bold text-rose-600 border-r border-slate-200">
                        {(row.badIngotsKg ?? 0).toLocaleString()}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-right text-xs font-semibold text-slate-700 border-r border-slate-200">
                        {piecesVal !== undefined ? piecesVal.toLocaleString() : '—'}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-right border-r border-slate-200">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${effBadgeClass(
                            effVal,
                            row.efficiencyStatus
                          )}`}
                        >
                          {effVal.toFixed(2)}%
                        </span>
                      </td>

                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {isApprovedLocked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Lock size={11} />
                            Approved
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  setEditEntry(row);
                                  setDialogOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                            {!canEdit && !canDelete && (
                              <span className="text-[11px] text-slate-400">Locked</span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {!isTableLoading && sorted.length > 0 && (
              <tfoot className="bg-slate-50 border-t border-slate-200">
                <tr>
                  <td colSpan={4} className="px-3.5 py-2.5 border-r border-slate-200 sticky left-0 z-20 bg-slate-50 shadow-[2px_0_5px_rgba(15,23,42,0.05)]" />
                  <td
                    colSpan={4}
                    className="px-3.5 py-2.5 text-right text-xs font-bold uppercase tracking-wider text-slate-600 border-r border-slate-200"
                  >
                    Total
                  </td>
                  {productionMaterials.map((f) => (
                    <td
                      key={f.id}
                      className="px-3.5 py-2.5 text-right text-xs font-bold text-slate-800 border-r border-slate-200"
                    >
                      {totals.materials[f.id] > 0
                        ? totals.materials[f.id].toLocaleString()
                        : '—'}
                    </td>
                  ))}
                  <td className="px-3.5 py-2.5 text-right text-xs font-bold text-slate-900 border-r border-slate-200">
                    {totals.totalInput.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs font-bold text-emerald-700 border-r border-slate-200">
                    {totals.goodIngots.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs font-bold text-rose-600 border-r border-slate-200">
                    {totals.badIngotsKg.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs font-bold text-slate-800 border-r border-slate-200">
                    {totals.pieces.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs font-bold text-slate-800 border-r border-slate-200">
                    {totals.averageEfficiency.toFixed(2)}%
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {!isTableLoading && sorted.length > 0 && (
          <div className="bg-slate-50/70 border-t border-slate-200 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
            <div className="flex items-center gap-2.5">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-700 focus:outline-none"
              >
                {[10, 25, 50, 100].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span>heats</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sorted.length)}–
                {Math.min(currentPage * pageSize, sorted.length)} of {sorted.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <IconButton
                size="small"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                sx={{ border: '1px solid #E2E8F0', bgcolor: '#FFFFFF', width: 28, height: 28 }}
              >
                <ChevronLeft size={14} />
              </IconButton>
              <span className="px-2 text-xs font-semibold text-slate-700">
                {currentPage} / {totalPages}
              </span>
              <IconButton
                size="small"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                sx={{ border: '1px solid #E2E8F0', bgcolor: '#FFFFFF', width: 28, height: 28 }}
              >
                <ChevronRight size={14} />
              </IconButton>
            </div>
          </div>
        )}
      </div>

      {/* ── Add / Edit Dialog ── */}
      <ProductionEntryDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        editEntry={editEntry}
        nextProductionId={nextProductionId}
      />

      {/* ── Delete Confirm Dialog ── */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box sx={{ p: 1, bgcolor: '#FEF2F2', borderRadius: 1.5, display: 'flex' }}>
            <AlertTriangle size={18} color="#DC2626" />
          </Box>
          <Typography sx={{ fontWeight: 700 }}>Delete Production Entry?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', lineHeight: 1.6 }}>
            Permanently delete heat <strong style={{ color: '#0F172A' }}>{deleteTarget?.heatNo}</strong>?
            This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setDeleteTarget(null)} variant="outlined" disabled={deleting}>
            Cancel
          </Button>
          <Button
            onClick={handleDelete}
            variant="contained"
            color="error"
            disabled={deleting}
            sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}
          >
            {deleting ? <CircularProgress size={14} sx={{ color: '#fff' }} /> : 'Delete'}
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
    </div>
  );
};

export default ProductionLedgerPage;
