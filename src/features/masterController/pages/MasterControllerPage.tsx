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
} from '@mui/material';
import {
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Database,
  X,
} from 'lucide-react';
import type { MaterialMaster, MaterialMasterFormData } from '../types/materialMaster.types';
import {
  subscribeMaterials,
  addMaterial,
  updateMaterial,
  toggleMaterialStatus,
  deleteMaterial,
  seedDefaultMaterials,
} from '../services/materialMaster.service';
import { subscribeWarehouseStockMap } from '../../warehouse/services/warehouse.service';
import MaterialDialog from '../components/MaterialDialog';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../../../context/AuthContext';

type SearchColumn = 'all' | 'materialId' | 'materialCode' | 'materialName';

const MasterControllerPage = () => {
  const { canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('masterController');
  const canDelete = canDeleteModule('masterController');
  const [materials, setMaterials] = useState<MaterialMaster[]>([]);
  const [warehouseStockMap, setWarehouseStockMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Search, inline column filters & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<SearchColumn>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [colFilters, setColFilters] = useState({
    materialId: '',
    materialCode: '',
    materialName: '',
    status: '',
  });
  const [filterStatus, setFilterStatus] = useState<'All' | 'Active' | 'Disabled'>('All');

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<string>('materialId');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Dialogs
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editMaterial, setEditMaterial] = useState<MaterialMaster | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<MaterialMaster | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const unsubMaterials = subscribeMaterials((data) => {
      setMaterials(data);
      setLoading(false);
    });
    const unsubStock = subscribeWarehouseStockMap((map) => {
      setWarehouseStockMap(map);
    });
    return () => {
      unsubMaterials();
      unsubStock();
    };
  }, []);

  const getAvailableQty = (m: MaterialMaster): number => {
    const normCode = (m.materialCode || '').trim().toUpperCase();
    if (warehouseStockMap[m.id] !== undefined) return warehouseStockMap[m.id];
    if (m.materialId && warehouseStockMap[m.materialId] !== undefined) return warehouseStockMap[m.materialId];
    if (normCode && warehouseStockMap[normCode] !== undefined) return warehouseStockMap[normCode];
    return Number(m.currentAvailableQty ?? 0);
  };

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return materials.filter((m) => {
      const id = (m.materialId || '').toLowerCase();
      const code = (m.materialCode || '').toLowerCase();
      const name = (m.materialName || '').toLowerCase();
      const status = (m.status || '').toLowerCase();

      let queryMatch = true;
      if (q) {
        if (searchColumn === 'materialId') queryMatch = id.includes(q);
        else if (searchColumn === 'materialCode') queryMatch = code.includes(q);
        else if (searchColumn === 'materialName') queryMatch = name.includes(q);
        else queryMatch = id.includes(q) || code.includes(q) || name.includes(q);
      }

      const colMatch =
        (!colFilters.materialId || id.includes(colFilters.materialId.toLowerCase())) &&
        (!colFilters.materialCode || code.includes(colFilters.materialCode.toLowerCase())) &&
        (!colFilters.materialName || name.includes(colFilters.materialName.toLowerCase())) &&
        (!colFilters.status || status.includes(colFilters.status.toLowerCase()));

      const advStatus = filterStatus === 'All' || m.status === filterStatus;

      return queryMatch && colMatch && advStatus;
    });
  }, [materials, searchQuery, searchColumn, colFilters, filterStatus]);

  const sortedMaterials = useMemo(() => {
    const arr = [...filteredMaterials];
    arr.sort((a, b) => {
      let av: any;
      let bv: any;
      if (sortKey === 'updatedAt') {
        av = a.updatedAt instanceof Timestamp ? a.updatedAt.seconds : 0;
        bv = b.updatedAt instanceof Timestamp ? b.updatedAt.seconds : 0;
      } else if (sortKey === 'currentAvailableQty') {
        av = getAvailableQty(a);
        bv = getAvailableQty(b);
      } else {
        av = (a as any)[sortKey];
        bv = (b as any)[sortKey];
      }

      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const as = (av ?? '').toString().toLowerCase();
      const bs = (bv ?? '').toString().toLowerCase();
      if (as < bs) return sortDir === 'asc' ? -1 : 1;
      if (as > bs) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filteredMaterials, sortKey, sortDir, warehouseStockMap]);

  const totalPages = Math.ceil(sortedMaterials.length / pageSize) || 1;
  const paginatedMaterials = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedMaterials.slice(start, start + pageSize);
  }, [sortedMaterials, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchColumn, colFilters, filterStatus, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleSave = async (form: MaterialMasterFormData) => {
    if (editMaterial) {
      await updateMaterial(editMaterial.id, form);
    } else {
      await addMaterial(form, materials);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    setActionLoading(true);
    try {
      await deleteMaterial(deleteConfirm.id);
      setDeleteConfirm(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultMaterials();
    } finally {
      setSeeding(false);
    }
  };

  const formatDate = (ts: Timestamp | undefined) => {
    if (!ts) return '—';
    return ts.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const SortHeader = ({ label, colKey }: { label: string; colKey: string }) => {
    const isActive = sortKey === colKey;
    return (
      <th
        onClick={() => handleSort(colKey)}
        className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 cursor-pointer hover:bg-slate-100 select-none border-b border-slate-200 border-r border-slate-100 last:border-r-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span>{label}</span>
          <span className="inline-flex items-center -space-x-0.5">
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

  return (
    <div className="max-w-full">
      {/* ── Page Header ── */}
      <div className="mb-5">
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Material Master</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Central configuration for all ERP raw materials and current available quantities
        </p>
      </div>

      {/* ── Search & Action Toolbar Card ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all fields (ID, Code, Material Name)..."
              className="w-full h-10 pl-10 pr-4 text-[13px] rounded-[10px] border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as SearchColumn)}
            className="h-10 px-3 text-[13px] font-medium rounded-[10px] border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="all">All Columns</option>
            <option value="materialId">Material ID</option>
            <option value="materialCode">Code</option>
            <option value="materialName">Material Name</option>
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

            {materials.length === 0 && !loading && (
              <Button
                variant="outlined"
                startIcon={seeding ? <CircularProgress size={14} /> : <Database size={14} />}
                onClick={handleSeedDefaults}
                disabled={seeding}
                sx={{ height: 40, px: 2, fontSize: '0.8rem' }}
              >
                {seeding ? 'Loading...' : 'Load Defaults'}
              </Button>
            )}

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={() => {
                  setEditMaterial(null);
                  setDialogOpen(true);
                }}
                sx={{ height: 40, px: 2.25, fontSize: '0.8rem' }}
              >
                Add Material
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Disabled">Disabled</option>
            </select>

            {(filterStatus !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilterStatus('All');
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
              <h2 className="text-[15px] font-bold text-slate-900">Material Master Registry</h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                {sortedMaterials.length} Materials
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
                <SortHeader label="ID" colKey="materialId" />
                <SortHeader label="Code" colKey="materialCode" />
                <SortHeader label="Material Name" colKey="materialName" />
                <SortHeader label="Efficiency" colKey="efficiencyPercentage" />
                <SortHeader label="Min. Stock" colKey="minimumStockKg" />
                <SortHeader label="Available Qty" colKey="currentAvailableQty" />
                <SortHeader label="Status" colKey="status" />
                <SortHeader label="Updated" colKey="updatedAt" />
                <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200">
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
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.materialId}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, materialId: e.target.value }))
                      }
                      placeholder="Filter ID..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.materialCode}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, materialCode: e.target.value }))
                      }
                      placeholder="Filter code..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.materialName}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, materialName: e.target.value }))
                      }
                      placeholder="Filter name..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100" />
                  <th className="px-3 py-2 border-r border-slate-100" />
                  <th className="px-3 py-2 border-r border-slate-100" />
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.status}
                      onChange={(e) => setColFilters((p) => ({ ...p, status: e.target.value }))}
                      placeholder="Filter status..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100" />
                  <th className="px-3 py-2" />
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 9 }).map((__, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <Skeleton height={18} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedMaterials.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-400">
                    No materials found. Click &ldquo;+ Add Material&rdquo; or &ldquo;Load Defaults&rdquo;.
                  </td>
                </tr>
              ) : (
                paginatedMaterials.map((m) => {
                  const avail = getAvailableQty(m);
                  const lowStock = avail < m.minimumStockKg;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[12.5px] font-bold text-[#0F3D5E]">
                        {m.materialId}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold font-mono bg-slate-100 text-slate-800">
                          {m.materialCode}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[13px] font-semibold text-slate-900">
                        {m.materialName}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            m.efficiencyPercentage >= 90
                              ? 'bg-emerald-50 text-emerald-700'
                              : m.efficiencyPercentage >= 80
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {m.efficiencyPercentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-slate-600 font-medium">
                        {m.minimumStockKg.toLocaleString()} {m.unit}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-[12.5px] font-bold ${
                            lowStock ? 'text-amber-600' : 'text-emerald-700'
                          }`}
                        >
                          {avail.toLocaleString()} {m.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleMaterialStatus(m.id, m.status)}
                          title="Click to toggle status"
                          className="cursor-pointer"
                        >
                          {m.status === 'Active' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
                              <CheckCircle2 size={12} />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              <XCircle size={12} />
                              Disabled
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[12px] text-slate-400">
                        {formatDate(m.updatedAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditMaterial({
                                  ...m,
                                  currentAvailableQty: getAvailableQty(m),
                                });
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
                              onClick={() => setDeleteConfirm(m)}
                              className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                          {!canEdit && !canDelete && (
                            <span className="text-[11px] text-slate-400">Locked</span>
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

        {!loading && sortedMaterials.length > 0 && (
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
              <span>materials</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sortedMaterials.length)}–
                {Math.min(currentPage * pageSize, sortedMaterials.length)} of {sortedMaterials.length}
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

      {/* ── Material Dialog ── */}
      <MaterialDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        editMaterial={editMaterial}
      />

      {/* ── Delete Confirmation ── */}
      <Dialog
        open={!!deleteConfirm}
        onClose={() => !actionLoading && setDeleteConfirm(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box sx={{ p: 1, bgcolor: '#FEF2F2', borderRadius: 1.5, display: 'flex' }}>
            <AlertTriangle size={18} color="#DC2626" />
          </Box>
          <Typography sx={{ fontWeight: 700 }}>Delete Material?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', lineHeight: 1.6 }}>
            Permanently delete{' '}
            <strong style={{ color: '#0F172A' }}>{deleteConfirm?.materialName}</strong> (
            {deleteConfirm?.materialCode})? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setDeleteConfirm(null)} variant="outlined" disabled={actionLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            variant="contained"
            color="error"
            disabled={actionLoading}
            sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}
          >
            {actionLoading ? <CircularProgress size={14} sx={{ color: 'white' }} /> : 'Delete Permanently'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default MasterControllerPage;
