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
  Popover,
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
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import type {
  AlloyMaster,
  AlloyMasterFormData,
  AlloyStatus,
} from '../types/alloyMaster.types';
import { ALLOY_CATEGORIES } from '../types/alloyMaster.types';
import {
  subscribeAlloys,
  addAlloy,
  updateAlloy,
  deleteAlloy,
} from '../services/alloyMaster.service';
import AlloyDialog from '../components/AlloyDialog';
import { useAuth } from '../../../context/AuthContext';

type SearchColumn = 'all' | 'alloyCode' | 'alloyName' | 'alloyCategory' | 'keyProperties';

const fmtRange = (min: number, max: number) => {
  if (min === 0 && max === 0) return '—';
  if (min === 0) return `≤ ${max}%`;
  if (min === max) return `${min}%`;
  return `${min}–${max}%`;
};

const AlloyMasterPage = () => {
  const { user, canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('alloyMaster');
  const canDelete = canDeleteModule('alloyMaster');
  const [alloys, setAlloys] = useState<AlloyMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableMaximized, setTableMaximized] = useState(false);

  // Search, inline column filters & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchColumn, setSearchColumn] = useState<SearchColumn>('all');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [colFilters, setColFilters] = useState({
    alloyCode: '',
    alloyName: '',
    alloyCategory: '',
    status: '',
  });

  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<AlloyStatus | 'All'>('All');
  const [filterBIS, setFilterBIS] = useState<'All' | 'Yes' | 'No'>('All');
  const [filterISO, setFilterISO] = useState<'All' | 'Yes' | 'No'>('All');

  // Sorting & Pagination
  const [sortKey, setSortKey] = useState<string>('alloyCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Chemistry popover
  const [chemAnchor, setChemAnchor] = useState<HTMLElement | null>(null);
  const [chemAlloy, setChemAlloy] = useState<AlloyMaster | null>(null);

  // Dialogs
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editAlloy, setEditAlloy] = useState<AlloyMaster | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<AlloyMaster | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const unsub = subscribeAlloys((data) => {
      setAlloys(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const filteredAlloys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return alloys.filter((a) => {
      const code = (a.alloyCode || '').toLowerCase();
      const name = (a.alloyName || '').toLowerCase();
      const category = (a.alloyCategory || '').toLowerCase();
      const props = (a.keyProperties || '').toLowerCase();
      const desc = (a.description || '').toLowerCase();
      const status = (a.status || '').toLowerCase();

      let queryMatch = true;
      if (q) {
        if (searchColumn === 'alloyCode') queryMatch = code.includes(q);
        else if (searchColumn === 'alloyName') queryMatch = name.includes(q);
        else if (searchColumn === 'alloyCategory') queryMatch = category.includes(q);
        else if (searchColumn === 'keyProperties') queryMatch = props.includes(q) || desc.includes(q);
        else {
          queryMatch =
            code.includes(q) ||
            name.includes(q) ||
            category.includes(q) ||
            props.includes(q) ||
            desc.includes(q);
        }
      }

      const colMatch =
        (!colFilters.alloyCode || code.includes(colFilters.alloyCode.toLowerCase())) &&
        (!colFilters.alloyName || name.includes(colFilters.alloyName.toLowerCase())) &&
        (!colFilters.alloyCategory || category.includes(colFilters.alloyCategory.toLowerCase())) &&
        (!colFilters.status || status.includes(colFilters.status.toLowerCase()));

      const advCategory = filterCategory === 'All' || a.alloyCategory === filterCategory;
      const advStatus = filterStatus === 'All' || a.status === filterStatus;
      const advBis =
        filterBIS === 'All' ||
        (filterBIS === 'Yes' && a.bisCompliant) ||
        (filterBIS === 'No' && !a.bisCompliant);
      const advIso =
        filterISO === 'All' ||
        (filterISO === 'Yes' && a.isoCompliant) ||
        (filterISO === 'No' && !a.isoCompliant);

      return queryMatch && colMatch && advCategory && advStatus && advBis && advIso;
    });
  }, [
    alloys,
    searchQuery,
    searchColumn,
    colFilters,
    filterCategory,
    filterStatus,
    filterBIS,
    filterISO,
  ]);

  const sortedAlloys = useMemo(() => {
    const arr = [...filteredAlloys];
    arr.sort((a, b) => {
      const av = (a as any)[sortKey];
      const bv = (b as any)[sortKey];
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
  }, [filteredAlloys, sortKey, sortDir]);

  const totalPages = Math.ceil(sortedAlloys.length / pageSize) || 1;
  const paginatedAlloys = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedAlloys.slice(start, start + pageSize);
  }, [sortedAlloys, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    searchColumn,
    colFilters,
    filterCategory,
    filterStatus,
    filterBIS,
    filterISO,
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

  const displayName = user?.displayName ?? user?.email ?? 'Admin';

  const handleSave = async (form: AlloyMasterFormData) => {
    if (editAlloy) {
      await updateAlloy(editAlloy.id, form, displayName);
    } else {
      await addAlloy(form, displayName);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    setActionLoading(true);
    try {
      await deleteAlloy(deleteConfirm.id);
      setDeleteConfirm(null);
    } finally {
      setActionLoading(false);
    }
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
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Alloy Master</h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Template library for all alloy grades — chemical composition, compliance &amp; pricing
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
              placeholder="Search all fields (Code, Name, Category, Properties)..."
              className="w-full h-10 pl-10 pr-4 text-[13px] rounded-[10px] border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as SearchColumn)}
            className="h-10 px-3 text-[13px] font-medium rounded-[10px] border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="all">All Columns</option>
            <option value="alloyCode">Alloy Code</option>
            <option value="alloyName">Alloy Name</option>
            <option value="alloyCategory">Category</option>
            <option value="keyProperties">Properties</option>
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

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={() => {
                  setEditAlloy(null);
                  setDialogOpen(true);
                }}
                sx={{ height: 40, px: 2.25, fontSize: '0.8rem' }}
              >
                Add Alloy
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {ALLOY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              value={filterBIS}
              onChange={(e) => setFilterBIS(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">BIS: All</option>
              <option value="Yes">BIS Compliant</option>
              <option value="No">Non-BIS</option>
            </select>

            <select
              value={filterISO}
              onChange={(e) => setFilterISO(e.target.value as any)}
              className="h-9 px-3 text-xs font-medium rounded-[10px] border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none"
            >
              <option value="All">ISO: All</option>
              <option value="Yes">ISO Compliant</option>
              <option value="No">Non-ISO</option>
            </select>

            {(filterCategory !== 'All' ||
              filterStatus !== 'All' ||
              filterBIS !== 'All' ||
              filterISO !== 'All' ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilterCategory('All');
                  setFilterStatus('All');
                  setFilterBIS('All');
                  setFilterISO('All');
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
              <h2 className="text-[15px] font-bold text-slate-900">Alloy Master Library</h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                {sortedAlloys.length} Alloys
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
                <SortHeader label="Alloy Code" colKey="alloyCode" />
                <SortHeader label="Alloy Name" colKey="alloyName" />
                <SortHeader label="Category" colKey="alloyCategory" />
                <SortHeader label="Margin %" colKey="defaultSellingMarginPercentage" />
                <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 border-r border-slate-100">
                  Compliance
                </th>
                <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 border-r border-slate-100">
                  Chemistry
                </th>
                <SortHeader label="Status" colKey="status" />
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
                      value={colFilters.alloyCode}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, alloyCode: e.target.value }))
                      }
                      placeholder="Filter code..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.alloyName}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, alloyName: e.target.value }))
                      }
                      placeholder="Filter alloy name..."
                      className="w-full h-8 px-2.5 text-xs font-normal rounded-lg border border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                  </th>
                  <th className="px-3 py-2 border-r border-slate-100">
                    <input
                      type="text"
                      value={colFilters.alloyCategory}
                      onChange={(e) =>
                        setColFilters((p) => ({ ...p, alloyCategory: e.target.value }))
                      }
                      placeholder="Filter category..."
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
                  <th className="px-3 py-2" />
                </tr>
              )}
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((__, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <Skeleton height={18} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedAlloys.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                    No alloys found. Click &ldquo;+ Add Alloy&rdquo; to create your first alloy grade.
                  </td>
                </tr>
              ) : (
                paginatedAlloys.map((a) => {
                  const primaryColor = a.displayColors?.primaryColor ?? a.displayColor ?? '#0F172A';
                  const activeElements = (a.chemicalComposition || []).filter(
                    (e) => e.min > 0 || e.max > 0
                  );

                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 border border-black/10"
                            style={{ backgroundColor: primaryColor }}
                          />
                          <span className="font-mono text-[12.5px] font-bold text-[#0F3D5E]">
                            {a.alloyCode}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="text-[13px] font-semibold text-slate-900">{a.alloyName}</div>
                        {(a.keyProperties || a.description) && (
                          <div className="text-[11px] text-slate-400 truncate max-w-[260px]">
                            {a.keyProperties || a.description}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 text-slate-700">
                          {a.alloyCategory}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] font-semibold text-slate-800">
                        {a.defaultSellingMarginPercentage ?? 0}%
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              a.bisCompliant
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            BIS
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              a.isoCompliant
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            ISO
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            setChemAnchor(e.currentTarget);
                            setChemAlloy(a);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                        >
                          <span>{activeElements.length} Elements</span>
                          <ChevronDown size={13} className="text-slate-500" />
                        </button>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {a.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
                            <CheckCircle2 size={12} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <XCircle size={12} />
                            Inactive
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditAlloy(a);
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
                              onClick={() => setDeleteConfirm(a)}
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

        {!loading && sortedAlloys.length > 0 && (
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
              <span>alloys</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sortedAlloys.length)}–
                {Math.min(currentPage * pageSize, sortedAlloys.length)} of {sortedAlloys.length}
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

      {/* ── Chemistry Popover ── */}
      <Popover
        open={Boolean(chemAnchor)}
        anchorEl={chemAnchor}
        onClose={() => {
          setChemAnchor(null);
          setChemAlloy(null);
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75,
              width: 280,
              p: 1.5,
              borderRadius: '14px',
              border: '1px solid #E5E7EB',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.1)',
            },
          },
        }}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-2 mb-2 border-b border-slate-100">
          {chemAlloy?.alloyCode} — Target Chemistry
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(chemAlloy?.chemicalComposition || []).map((el, i) => (
            <div
              key={i}
              className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-slate-50"
            >
              <span className="font-bold text-slate-800">{el.element}</span>
              <span className="font-mono text-slate-600">{fmtRange(el.min, el.max)}</span>
            </div>
          ))}
        </div>
      </Popover>

      {/* ── Add / Edit Alloy Dialog ── */}
      <AlloyDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        editAlloy={editAlloy}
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
          <Typography sx={{ fontWeight: 700 }}>Delete Alloy?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', lineHeight: 1.6 }}>
            Permanently delete <strong style={{ color: '#0F172A' }}>{deleteConfirm?.alloyName}</strong> (
            {deleteConfirm?.alloyCode})? This action cannot be undone.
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

export default AlloyMasterPage;
