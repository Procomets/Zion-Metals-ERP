import { useState, useEffect, useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Pagination,
  Snackbar,
  Typography,
} from '@mui/material';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle,
  Filter,
  FlaskConical,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  fetchQualityControlEntries,
  approveQualityControl,
  deleteQualityControlEntry,
} from '../../qualityControl/services/qualityControl.service';
import type { QualityControlEntry } from '../../qualityControl/types/qualityControl.types';
import EditQCDialog from '../../qualityControl/components/EditQCDialog';
import { QCEntryModal } from '../../qualityControl/components/QCEntryModal';
import { fetchProductionLedger } from '../../productionLedger/services/productionLedger.service';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';
import { fetchFinishedGoods } from '../../finishedGoods/services/finishedGoods.service';
import { useAuth } from '../../../context/AuthContext';
import { Timestamp } from 'firebase/firestore';
import { subscribeToLockStatus } from '../../../services/settings.service';

type SortKey = 'date' | 'heatNo' | 'productionId' | 'alloyType' | 'supervisorName' | 'overallStatus' | 'verified';

const PMQualityControlPage = () => {
  const { profile, canViewModule, canEditModule, canDeleteModule } = useAuth();
  const canViewQC = canViewModule('qualityControl');
  const canEditQC = canEditModule('qualityControl');
  const canViewApproval = canViewModule('qualityApproval');
  const canEditApproval = canEditModule('qualityApproval');
  const canDeleteApproval = canDeleteModule('qualityApproval');

  const [activeSection, setActiveSection] = useState<'qc' | 'approval'>(() =>
    canViewQC ? 'qc' : 'approval'
  );

  useEffect(() => {
    if (activeSection === 'qc' && !canViewQC && canViewApproval) {
      setActiveSection('approval');
    } else if (activeSection === 'approval' && !canViewApproval && canViewQC) {
      setActiveSection('qc');
    }
  }, [activeSection, canViewQC, canViewApproval]);

  const [entries, setEntries] = useState<QualityControlEntry[]>([]);
  const [productionEntries, setProductionEntries] = useState<ProductionLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtering, sorting & table controls
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(12);
  const [tableMaximized, setTableMaximized] = useState(false);

  const [selectedQC, setSelectedQC] = useState<QualityControlEntry | null>(null);
  const [entryTarget, setEntryTarget] = useState<{
    production: ProductionLedgerEntry;
    existingQc?: QualityControlEntry | null;
  } | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<QualityControlEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [approvedHeats, setApprovedHeats] = useState<Set<string>>(new Set());
  const [remarks, setRemarks] = useState('');
  const [processing, setProcessing] = useState(false);
  const [isLocked, setIsLocked] = useState(true);

  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error';
  }>({ open: false, message: '', severity: 'success' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [qcData, prodData, fgData] = await Promise.all([
        fetchQualityControlEntries(),
        fetchProductionLedger(),
        fetchFinishedGoods(),
      ]);
      setEntries(qcData);
      setProductionEntries(prodData);
      const approved = new Set(
        fgData.filter((fg) => fg.manuallyApproved === true).map((fg) => fg.heatNo)
      );
      setApprovedHeats(approved);
    } catch (err) {
      console.error(err);
      setError('Failed to load quality control records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    const unsubscribe = subscribeToLockStatus((status) => {
      setIsLocked(status);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleView = (qc: QualityControlEntry) => {
    setSelectedQC(qc);
    setViewDialogOpen(true);
  };

  const handleEdit = (qc: QualityControlEntry) => {
    setSelectedQC(qc);
    setEditDialogOpen(true);
  };

  const handleOpenApprove = (qc: QualityControlEntry) => {
    setSelectedQC(qc);
    setRemarks('');
    setApproveDialogOpen(true);
  };

  const handleApprove = async () => {
    if (!selectedQC || !profile) return;
    setProcessing(true);
    try {
      await approveQualityControl(selectedQC.id, profile.name, remarks);
      setApproveDialogOpen(false);
      setSnackbar({
        open: true,
        message: `QC record for ${selectedQC.heatNo} approved.`,
        severity: 'success',
      });
      setSelectedQC(null);
      await loadData();
    } catch (err) {
      console.error(err);
      setSnackbar({
        open: true,
        message: 'Failed to approve Quality Control record.',
        severity: 'error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQualityControlEntry(deleteTarget.id);
      setDeleteTarget(null);
      setSnackbar({
        open: true,
        message: 'Quality Control record deleted.',
        severity: 'success',
      });
      await loadData();
    } catch (err) {
      console.error(err);
      setSnackbar({
        open: true,
        message: 'Failed to delete QC record.',
        severity: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '—';
    const d = ts instanceof Timestamp ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const toMillis = (ts: any) => {
    if (!ts) return 0;
    const d = ts instanceof Timestamp ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  };

  // Map existing QC entries by normalized heatNo or productionLedgerId
  const qcLookup = useMemo(() => {
    const byProdId = new Map<string, QualityControlEntry>();
    const byHeat = new Map<string, QualityControlEntry>();
    entries.forEach((qc) => {
      if (qc.productionLedgerId) byProdId.set(qc.productionLedgerId, qc);
      const norm = (qc.heatNo || '').trim().toLowerCase();
      if (norm && !byHeat.has(norm)) byHeat.set(norm, qc);
    });
    return { byProdId, byHeat };
  }, [entries]);

  // Section 1: Quality Control Queue (productions that have NOT met QC requirements)
  const pendingQcItems = useMemo(() => {
    return productionEntries
      .map((prod) => {
        const normHeat = (prod.heatNo || '').trim().toLowerCase();
        const matchedQc =
          qcLookup.byProdId.get(prod.id) || (normHeat ? qcLookup.byHeat.get(normHeat) : undefined);

        const needsQc =
          !matchedQc ||
          !matchedQc.supervisorSubmitted ||
          (matchedQc.overallStatus === 'FAIL' && !matchedQc.verified);

        return { prod, matchedQc, needsQc };
      })
      .filter((item) => item.needsQc)
      .filter(({ prod }) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.trim().toLowerCase();
        return (
          prod.heatNo?.toLowerCase().includes(q) ||
          prod.productionId?.toLowerCase().includes(q) ||
          prod.alloyType?.toLowerCase().includes(q) ||
          prod.operatorName?.toLowerCase().includes(q)
        );
      });
  }, [productionEntries, qcLookup, searchTerm]);

  // Section 2: Quality Approval Records (submitted QC entries)
  const submittedEntries = useMemo(
    () => entries.filter((e) => e.supervisorSubmitted),
    [entries]
  );

  const totalRecords = submittedEntries.length;
  const pendingApprovalCount = submittedEntries.filter((e) => !e.verified).length;
  const approvedRecords = submittedEntries.filter((e) => e.verified).length;

  const filteredApprovalEntries = useMemo(() => {
    return submittedEntries.filter((row) => {
      const searchMatch =
        !searchTerm ||
        row.productionId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.heatNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.alloyType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.supervisorName?.toLowerCase().includes(searchTerm.toLowerCase());

      let statusMatch = true;
      if (statusFilter === 'Approved') {
        statusMatch = !!row.verified;
      } else if (statusFilter === 'Pending') {
        statusMatch = row.supervisorSubmitted && !row.verified;
      }

      let dateMatch = true;
      if (startDate || endDate) {
        const rowDateObj = row.date instanceof Timestamp ? row.date.toDate() : new Date(row.date);
        if (startDate) {
          const start = new Date(startDate);
          start.setHours(0, 0, 0, 0);
          if (rowDateObj < start) dateMatch = false;
        }
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          if (rowDateObj > end) dateMatch = false;
        }
      }

      if (colFilters.heatNo && !(row.heatNo || '').toLowerCase().includes(colFilters.heatNo.toLowerCase())) {
        return false;
      }
      if (colFilters.productionId && !(row.productionId || '').toLowerCase().includes(colFilters.productionId.toLowerCase())) {
        return false;
      }
      if (colFilters.alloyType && !(row.alloyType || '').toLowerCase().includes(colFilters.alloyType.toLowerCase())) {
        return false;
      }
      if (colFilters.supervisorName && !(row.supervisorName || '').toLowerCase().includes(colFilters.supervisorName.toLowerCase())) {
        return false;
      }

      return searchMatch && statusMatch && dateMatch;
    });
  }, [submittedEntries, searchTerm, statusFilter, startDate, endDate, colFilters]);

  const sortedApprovalEntries = useMemo(() => {
    return [...filteredApprovalEntries].sort((a, b) => {
      if (sortKey === 'date') {
        const ma = toMillis(a.date);
        const mb = toMillis(b.date);
        return sortDir === 'asc' ? ma - mb : mb - ma;
      }
      if (sortKey === 'verified') {
        const va = a.verified ? 1 : 0;
        const vb = b.verified ? 1 : 0;
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      const va = String((a as any)[sortKey] || '');
      const vb = String((b as any)[sortKey] || '');
      return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [filteredApprovalEntries, sortKey, sortDir]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, startDate, endDate, colFilters]);

  const totalPages = Math.max(1, Math.ceil(sortedApprovalEntries.length / pageSize));
  const pagedApprovalEntries = sortedApprovalEntries.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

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

  const renderApprovalTableCard = () => (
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
              Quality Approval Records
            </Typography>
            <Chip
              label={`${sortedApprovalEntries.length} Records`}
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
        <table className="w-full min-w-[940px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Date" colKey="date" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Heat No" colKey="heatNo" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Process ID" colKey="productionId" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Alloy" colKey="alloyType" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Supervisor" colKey="supervisorName" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="QC Status" colKey="overallStatus" />
              </th>
              <th className="px-3.5 py-3 border-r border-slate-200 whitespace-nowrap">
                <SortHeader label="Approval Status" colKey="verified" />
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
                  { key: '', ph: '' },
                  { key: 'heatNo', ph: 'Filter heat...' },
                  { key: 'productionId', ph: 'Filter ID...' },
                  { key: 'alloyType', ph: 'Filter alloy...' },
                  { key: 'supervisorName', ph: 'Filter supervisor...' },
                  { key: '', ph: '' },
                  { key: '', ph: '' },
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
                <td colSpan={8} className="text-center py-10 text-xs text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : pagedApprovalEntries.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-10 text-sm text-slate-500">
                  No submitted QC records found matching filters.
                </td>
              </tr>
            ) : (
              pagedApprovalEntries.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs font-medium text-slate-700">
                    {formatDate(row.date)}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs font-bold text-slate-900">
                    {row.heatNo}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap font-mono text-xs font-semibold text-slate-700">
                    {row.productionId || '—'}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {row.alloyType}
                    </span>
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap text-xs text-slate-700">
                    {row.supervisorName}
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        row.overallStatus === 'PASS'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : row.overallStatus === 'FAIL'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {row.overallStatus || 'PENDING'}
                    </span>
                  </td>

                  <td className="px-3.5 py-3 border-r border-slate-100 whitespace-nowrap">
                    {row.verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Approved
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        Pending Approval
                      </span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleView(row)}
                        className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        View
                      </button>
                      {!(isLocked && approvedHeats.has(row.heatNo)) && (
                        <>
                          {canEditApproval && (
                            <button
                              type="button"
                              onClick={() => handleEdit(row)}
                              className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                          {canDeleteApproval && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                      {canEditApproval && row.supervisorSubmitted && !row.verified && (
                        <button
                          type="button"
                          onClick={() => handleOpenApprove(row)}
                          className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          Approve
                        </button>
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
          Showing {pagedApprovalEntries.length} of {sortedApprovalEntries.length} QC records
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
    <Box className="space-y-5 text-slate-800 antialiased max-w-full">
      {/* Header */}
      <Box className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Quality Control</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Lab inspection entry for pending productions and quality approval sign-off
          </p>
        </div>
        <Box className="flex items-center gap-2.5">
          <Button
            onClick={loadData}
            disabled={loading}
            variant="outlined"
            startIcon={<RefreshCw size={15} className={loading ? 'animate-spin' : ''} />}
            sx={{
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '13px',
              color: '#334155',
              borderColor: '#E2E8F0',
              backgroundColor: '#FFFFFF',
              '&:hover': { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
            }}
          >
            Refresh Data
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {/* Minimal Light KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canViewQC && (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Pending / Failed QC
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{pendingQcItems.length}</p>
          </div>
        )}
        {canViewApproval && (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Submitted Records
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalRecords}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Pending Approval
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{pendingApprovalCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Approved Records
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{approvedRecords}</p>
            </div>
          </>
        )}
      </div>

      {/* Light 2-Section Segmented Toggle (Quality Control | Quality Approval) */}
      {(canViewQC || canViewApproval) && (
        <div className="inline-flex p-1 rounded-xl bg-slate-100/90 border border-slate-200">
          {canViewQC && (
            <button
              type="button"
              onClick={() => setActiveSection('qc')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                activeSection === 'qc'
                  ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              <span>Quality Control</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  activeSection === 'qc'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-slate-200/70 text-slate-600 border-transparent'
                }`}
              >
                {pendingQcItems.length}
              </span>
            </button>
          )}
          {canViewApproval && (
            <button
              type="button"
              onClick={() => setActiveSection('approval')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                activeSection === 'approval'
                  ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              <span>Quality Approval</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  activeSection === 'approval'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-slate-200/70 text-slate-600 border-transparent'
                }`}
              >
                {pendingApprovalCount}
              </span>
            </button>
          )}
        </div>
      )}

      {/* SECTION 1: QUALITY CONTROL (Pending / Unmet QC Productions) */}
      {canViewQC && activeSection === 'qc' && (
        <div className="space-y-4">
          {/* Search Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="relative max-w-md">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Process ID, Heat Number, Alloy, or Operator..."
                className="w-full h-10 pl-9 pr-3.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
              />
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
              Loading production queue...
            </div>
          ) : pendingQcItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <CheckCircle size={32} className="mx-auto text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-slate-800">
                All production heats meet Quality Control requirements
              </p>
              <p className="text-xs text-slate-500 mt-1">
                New entries from Production Ledger awaiting lab values or re-check will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pendingQcItems.map(({ prod, matchedQc }) => {
                const isFailed = matchedQc?.overallStatus === 'FAIL';
                const totalInput =
                  prod.totalInputKg ??
                  (prod.materials || []).reduce((s, m) => s + (Number(m.weightKg) || 0), 0);

                return (
                  <div
                    key={prod.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-[15px] font-bold text-slate-900">
                              HEAT #{prod.heatNo}
                            </h3>
                            {prod.productionId && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10.5px] font-bold">
                                {prod.productionId}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatDate(prod.date)} • Alloy:{' '}
                            <strong className="text-slate-700">{prod.alloyType}</strong>
                          </p>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
                            isFailed
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {isFailed ? 'QC Failed' : 'Pending QC'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <User size={13} className="text-slate-400" />
                        <span>Operator: {prod.operatorName || '—'}</span>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl bg-slate-50 border border-slate-200/80 py-2.5 px-3">
                        <div className="pr-2">
                          <span className="block text-[10.5px] text-slate-400 font-medium">
                            Total Input
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {Number(totalInput).toFixed(1)} kg
                          </span>
                        </div>
                        <div className="px-3">
                          <span className="block text-[10.5px] text-slate-400 font-medium">
                            Good Ingots
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {Number(prod.goodIngots || 0).toFixed(1)} kg
                          </span>
                        </div>
                        <div className="pl-3">
                          <span className="block text-[10.5px] text-slate-400 font-medium">
                            Bad Ingots
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {Number(prod.badIngotsKg || 0).toFixed(1)} kg
                          </span>
                        </div>
                      </div>
                    </div>

                    {canEditQC && (
                      <button
                        type="button"
                        onClick={() =>
                          setEntryTarget({
                            production: prod,
                            existingQc: matchedQc || null,
                          })
                        }
                        className="w-full h-10 rounded-xl bg-[#E6F4F4] hover:bg-[#D0EFEF] text-[#0F4C5C] border border-[#BEE5E4] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <FlaskConical size={15} />
                        <span>{isFailed ? 'Re-check Quality Values' : 'Enter Quality Check'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: QUALITY APPROVAL */}
      {canViewApproval && activeSection === 'approval' && (
        <>
          {/* Light ERP Toolbar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search Process ID, Heat No, Alloy, Supervisor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
              />
            </div>

            <input
              type="date"
              title="Start Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-slate-900"
            />

            <input
              type="date"
              title="End Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-slate-900"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
            >
              <option value="All">All Records</option>
              <option value="Pending">Pending Approval</option>
              <option value="Approved">Approved</option>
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
                  ? { bgcolor: '#E2E8F0', color: '#0F172A', boxShadow: 'none', '&:hover': { bgcolor: '#CBD5E1', boxShadow: 'none' } }
                  : { borderColor: '#E2E8F0', bgcolor: '#FFFFFF', color: '#0F172A' }),
              }}
            >
              Column Filters
            </Button>
          </div>

          {tableMaximized && (
            <div
              className="fixed inset-0 bg-black/40 z-[1290]"
              onClick={() => setTableMaximized(false)}
            />
          )}
          {renderApprovalTableCard()}
        </>
      )}

      {/* QC Entry Modal (Enter Quality Check) */}
      <QCEntryModal
        open={!!entryTarget}
        onClose={() => setEntryTarget(null)}
        production={entryTarget?.production || null}
        existingQc={entryTarget?.existingQc || null}
        onSubmitted={(msg) => {
          setSnackbar({ open: true, message: msg, severity: 'success' });
          void loadData();
        }}
      />

      {/* View Dialog */}
      <Dialog
        open={viewDialogOpen}
        onClose={() => setViewDialogOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', border: '1px solid #E2E8F0', bgcolor: '#F8FAFC', overflow: 'hidden' },
          },
        }}
      >
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-slate-900">
              QC Details — {selectedQC?.heatNo}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chemical element inspection summary and heat metadata
            </p>
          </div>
          <IconButton
            onClick={() => setViewDialogOpen(false)}
            size="small"
            sx={{ color: '#64748B', border: '1px solid #E2E8F0', width: 32, height: 32, borderRadius: '10px' }}
          >
            <X size={16} />
          </IconButton>
        </div>

        <DialogContent sx={{ p: 3 }}>
          {selectedQC && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Alloy</span>
                  <span className="font-bold text-slate-900">{selectedQC.alloyType}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Furnace</span>
                  <span className="font-bold text-slate-900">{selectedQC.furnaceNo || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Operator</span>
                  <span className="font-bold text-slate-900">{selectedQC.operatorName || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Supervisor</span>
                  <span className="font-bold text-slate-900">{selectedQC.supervisorName || '—'}</span>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Element Analysis
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  {selectedQC.elements?.map((el, i) => (
                    <Card
                      key={i}
                      elevation={0}
                      className={`p-3 border rounded-xl ${
                        el.status === 'PASS'
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-rose-200 bg-rose-50/70'
                      }`}
                    >
                      <Typography className="text-xs font-bold text-center text-slate-700">
                        {el.element}
                      </Typography>
                      <Typography className="text-lg font-extrabold text-center text-slate-900 mt-0.5">
                        {el.observedValue} {el.unit}
                      </Typography>
                      <Typography className="text-[10px] text-center text-slate-500">
                        Range: {el.minValue} – {el.maxValue}
                      </Typography>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>

        <div className="bg-white border-t border-slate-200 px-6 py-3 flex justify-end">
          <Button
            variant="outlined"
            onClick={() => setViewDialogOpen(false)}
            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600, color: '#0F172A', borderColor: '#CBD5E1' }}
          >
            Close
          </Button>
        </div>
      </Dialog>

      {/* Approve Dialog */}
      <Dialog
        open={approveDialogOpen}
        onClose={() => !processing && setApproveDialogOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', border: '1px solid #E2E8F0', bgcolor: '#F8FAFC', overflow: 'hidden' },
          },
        }}
      >
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900">Approve Quality Control</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Review all entered lab values and status before confirming approval.
              </p>
            </div>
            {selectedQC && (
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  selectedQC.overallStatus === 'PASS'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                Overall: {selectedQC.overallStatus || 'PENDING'}
              </span>
            )}
          </div>
          <IconButton
            size="small"
            onClick={() => setApproveDialogOpen(false)}
            disabled={processing}
            sx={{ color: '#64748B', border: '1px solid #E2E8F0', width: 32, height: 32, borderRadius: '10px' }}
          >
            <X size={16} />
          </IconButton>
        </div>

        <DialogContent sx={{ p: 3 }}>
          {selectedQC && (
            <div className="space-y-4">
              {selectedQC.overallStatus === 'FAIL' && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                  Warning: This heat failed one or more chemical specification limits. Please review carefully before approving.
                </div>
              )}

              {/* Metadata Grid */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Process ID</span>
                  <span className="font-mono font-bold text-slate-900">{selectedQC.productionId || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Heat No</span>
                  <span className="font-bold text-slate-900">{selectedQC.heatNo}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Date</span>
                  <span className="font-semibold text-slate-800">{formatDate(selectedQC.date)}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Alloy Type</span>
                  <span className="font-semibold text-slate-800">{selectedQC.alloyType}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Furnace</span>
                  <span className="font-semibold text-slate-800">{selectedQC.furnaceNo || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Operator</span>
                  <span className="font-semibold text-slate-800">{selectedQC.operatorName || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Supervisor</span>
                  <span className="font-semibold text-slate-800">{selectedQC.supervisorName || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block">Shift</span>
                  <span className="font-semibold text-slate-800">
                    {selectedQC.shiftStartTime ? `${selectedQC.shiftStartTime} ${selectedQC.shiftStartPeriod} – ${selectedQC.shiftEndTime} ${selectedQC.shiftEndPeriod}` : '—'}
                  </span>
                </div>
              </div>

              {/* Entered Chemical Composition Values & Status */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Entered Quality Control Values
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {(selectedQC.elements || []).length} elements tested
                  </span>
                </div>
                {selectedQC.elements && selectedQC.elements.length > 0 ? (
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 text-[10.5px] font-bold uppercase">
                        <th className="px-4 py-2 text-left border-r border-slate-200">Element</th>
                        <th className="px-3 py-2 text-right border-r border-slate-200">Min</th>
                        <th className="px-3 py-2 text-right border-r border-slate-200">Max</th>
                        <th className="px-3 py-2 text-right border-r border-slate-200">Observed</th>
                        <th className="px-3 py-2 text-center border-r border-slate-200">Unit</th>
                        <th className="px-4 py-2 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedQC.elements.map((el, i) => (
                        <tr key={i} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-bold text-slate-900 border-r border-slate-100">{el.element}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500 border-r border-slate-100">{el.minValue}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500 border-r border-slate-100">{el.maxValue}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 border-r border-slate-100">
                            {el.observedValue}
                          </td>
                          <td className="px-3 py-2 text-center text-slate-500 border-r border-slate-100">{el.unit || '%'}</td>
                          <td className="px-4 py-2 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                                el.status === 'PASS'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {el.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No element test values recorded.
                  </div>
                )}
              </div>

              {/* Verification Remarks */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Verification Remarks (Optional)
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add verification notes before approving..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 resize-y"
                />
              </div>
            </div>
          )}
        </DialogContent>

        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5">
          <Button
            variant="outlined"
            onClick={() => setApproveDialogOpen(false)}
            disabled={processing}
            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600, color: '#0F172A', borderColor: '#CBD5E1' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleApprove}
            variant="contained"
            disabled={processing}
            startIcon={processing ? <RefreshCw className="animate-spin" size={15} /> : <CheckCircle size={15} />}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              boxShadow: 'none',
              bgcolor: '#DCFCE7',
              color: '#166534',
              border: '1px solid #BBF7D0',
              '&:hover': { bgcolor: '#BBF7D0', boxShadow: 'none' },
            }}
          >
            Confirm Approval
          </Button>
        </div>
      </Dialog>

      <EditQCDialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        qcEntry={selectedQC}
        onSave={loadData}
      />

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle className="font-bold flex items-center gap-2">
          <X className="text-rose-600" size={20} /> Delete QC Entry
        </DialogTitle>
        <DialogContent>
          <Typography className="text-slate-600 text-sm">
            Are you sure you want to delete the Quality Control entry for Heat No{' '}
            <strong>{deleteTarget?.heatNo}</strong>? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions className="px-6 pb-4">
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button onClick={handleDelete} variant="contained" color="error" disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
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

export default PMQualityControlPage;
