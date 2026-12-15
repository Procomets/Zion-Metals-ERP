import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Chip,
  Alert,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  InputAdornment,
  Snackbar,
} from '@mui/material';
import {
  CheckCircle,
  Eye,
  AlertCircle,
  RefreshCw,
  Search,
  Edit,
  Trash2,
  X,
  FlaskConical,
  User,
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

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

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

  // Section 1: Quality Control Queue (productions that have NOT met QC requirements: Pending QC, Draft, or Failed QC)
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

  const filteredApprovalEntries = submittedEntries.filter((row) => {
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

    return searchMatch && statusMatch && dateMatch;
  });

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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canViewQC && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Pending / Failed QC
            </p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingQcItems.length}</p>
          </div>
        )}
        {canViewApproval && (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Submitted Records
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalRecords}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Pending Approval
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{pendingApprovalCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Approved Records
              </p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{approvedRecords}</p>
            </div>
          </>
        )}
      </div>

      {/* 2-Section Segmented Toggle (Quality Control | Quality Approval) */}
      {(canViewQC || canViewApproval) && (
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          {canViewQC && (
            <button
              type="button"
              onClick={() => setActiveSection('qc')}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                activeSection === 'qc'
                  ? 'bg-[#0B0F17] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Quality Control</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeSection === 'qc'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 text-slate-700'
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
              className={`px-5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                activeSection === 'approval'
                  ? 'bg-[#0B0F17] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Quality Approval</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeSection === 'approval'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 text-slate-700'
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
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="relative max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Process ID, Heat Number, Alloy, or Operator..."
                className="w-full h-9 pl-9 pr-3 text-xs rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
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
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-4"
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
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                            isFailed
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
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
                        className="w-full h-10 rounded-xl bg-[#0B0F17] hover:bg-[#1E293B] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
          {/* Filters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row gap-3 items-center">
            <TextField
              size="small"
              placeholder="Search Process ID, Heat No, Alloy, Supervisor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-1/3 bg-white"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} className="text-slate-400" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              type="date"
              size="small"
              label="Start Date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full sm:w-1/6 bg-white"
            />
            <TextField
              type="date"
              size="small"
              label="End Date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full sm:w-1/6 bg-white"
            />
            <FormControl size="small" className="w-full sm:w-1/4 bg-white">
              <InputLabel id="status-filter-label">Status</InputLabel>
              <Select
                labelId="status-filter-label"
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="All">All Records</MenuItem>
                <MenuItem value="Pending">Pending Approval</MenuItem>
                <MenuItem value="Approved">Approved</MenuItem>
              </Select>
            </FormControl>
          </div>

          {/* Table */}
          <TableContainer
            component={Paper}
            className="shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200 rounded-2xl overflow-hidden bg-white"
          >
            <Table>
              <TableHead className="bg-slate-50/90">
                <TableRow>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Date
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Heat No
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Process ID
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Alloy
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Supervisor
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    QC Status
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Approval Status
                  </TableCell>
                  <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500 text-center">
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : filteredApprovalEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                      No submitted QC records found matching filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredApprovalEntries.map((row) => (
                    <TableRow key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <TableCell className="text-slate-700">{formatDate(row.date)}</TableCell>
                      <TableCell className="font-bold text-[#0F3D5E]">{row.heatNo}</TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-slate-700">
                        {row.productionId || '—'}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={row.alloyType}
                          size="small"
                          className="bg-slate-100 text-slate-800 border border-slate-200 font-semibold"
                        />
                      </TableCell>
                      <TableCell className="text-slate-700">{row.supervisorName}</TableCell>
                      <TableCell>
                        <Chip
                          label={row.overallStatus || 'PENDING'}
                          size="small"
                          color={
                            row.overallStatus === 'PASS'
                              ? 'success'
                              : row.overallStatus === 'FAIL'
                                ? 'error'
                                : 'default'
                          }
                        />
                      </TableCell>
                      <TableCell>
                        {row.verified ? (
                          <Chip
                            label="Approved"
                            size="small"
                            color="success"
                            icon={<CheckCircle size={14} />}
                          />
                        ) : (
                          <Chip
                            label="Pending Approval"
                            size="small"
                            color="warning"
                            icon={<AlertCircle size={14} />}
                          />
                        )}
                      </TableCell>
                      <TableCell className="text-center whitespace-nowrap">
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
                                  className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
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
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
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
        PaperProps={{ sx: { borderRadius: '16px', border: '1px solid #E2E8F0' } }}
      >
        <DialogTitle className="font-bold text-slate-900 flex items-center justify-between">
          <span>QC Details - {selectedQC?.heatNo}</span>
          <IconButton
            onClick={() => setViewDialogOpen(false)}
            size="small"
            className="text-slate-400 hover:text-slate-700"
          >
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {selectedQC && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Typography className="text-xs text-slate-500">Alloy</Typography>
                  <Typography className="font-bold">{selectedQC.alloyType}</Typography>
                </div>
                <div>
                  <Typography className="text-xs text-slate-500">Furnace</Typography>
                  <Typography className="font-bold">{selectedQC.furnaceNo}</Typography>
                </div>
                <div>
                  <Typography className="text-xs text-slate-500">Operator</Typography>
                  <Typography className="font-bold">{selectedQC.operatorName}</Typography>
                </div>
                <div>
                  <Typography className="text-xs text-slate-500">Supervisor</Typography>
                  <Typography className="font-bold">{selectedQC.supervisorName}</Typography>
                </div>
              </div>

              <Typography className="font-bold mt-4 mb-2 border-b pb-1">
                Element Analysis
              </Typography>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {selectedQC.elements?.map((el, i) => (
                  <Card
                    key={i}
                    className={`p-2 border ${
                      el.status === 'PASS'
                        ? 'border-emerald-200 bg-emerald-50'
                        : 'border-rose-200 bg-rose-50'
                    }`}
                  >
                    <Typography className="text-xs font-bold text-center">{el.element}</Typography>
                    <Typography className="text-lg font-black text-center">
                      {el.observedValue} {el.unit}
                    </Typography>
                    <Typography className="text-[9px] text-center text-slate-500">
                      Range: {el.minValue} - {el.maxValue}
                    </Typography>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Approve Dialog */}
      <Dialog
        open={approveDialogOpen}
        onClose={() => !processing && setApproveDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: '18px', border: '1px solid #E2E8F0', bgcolor: '#F8FAFC' } }}
      >
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F3D5E]">Approve Quality Control</h2>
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
                  <span className="font-mono font-bold text-[#0F3D5E]">{selectedQC.productionId || '—'}</span>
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
                        <th className="px-4 py-2 text-left">Element</th>
                        <th className="px-3 py-2 text-right">Min</th>
                        <th className="px-3 py-2 text-right">Max</th>
                        <th className="px-3 py-2 text-right">Observed</th>
                        <th className="px-3 py-2 text-center">Unit</th>
                        <th className="px-4 py-2 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedQC.elements.map((el, i) => (
                        <tr key={i} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-bold text-slate-900">{el.element}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500">{el.minValue}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500">{el.maxValue}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                            {el.observedValue}
                          </td>
                          <td className="px-3 py-2 text-center text-slate-500">{el.unit || '%'}</td>
                          <td className="px-4 py-2 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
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
          <Button variant="outlined" onClick={() => setApproveDialogOpen(false)} disabled={processing}>
            Cancel
          </Button>
          <Button
            onClick={handleApprove}
            variant="contained"
            color="success"
            disabled={processing}
            startIcon={processing ? <RefreshCw className="animate-spin" size={16} /> : <CheckCircle size={16} />}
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
