import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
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
  RefreshCw,
  Search,
  ShieldPlus,
  Eye,
  Edit,
  CheckCircle2,
  Clock,
  ArrowRight,
  Trash2,
  IndianRupee,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import {
  subscribeActionNotifications,
  fetchQualityControlEntries,
  deleteQCNotification,
} from '../../qualityControl/services/qualityControl.service';
import type {
  QCNotification,
  QualityControlEntry,
} from '../../qualityControl/types/qualityControl.types';
import EnterQCDialog from '../../qualityControl/components/EnterQCDialog';
import EditQCDialog from '../../qualityControl/components/EditQCDialog';
import {
  fetchCostLedger,
  addCostEntry,
  updateCostEntry,
} from '../../costLedger/services/costLedger.service';
import type {
  CostLedgerEntry,
  CostLedgerFormData,
} from '../../costLedger/types/costLedger.types';
import CostEntryDialog from '../../costLedger/components/CostEntryDialog';
import { fetchFinishedGoods } from '../../finishedGoods/services/finishedGoods.service';
import {
  subscribeToLockStatus,
  subscribeToNotificationDeleteLock,
  verifyNotificationDeletePassword,
  setNotificationDeleteLock,
} from '../../../services/settings.service';
import { useAuth } from '../../../context/AuthContext';

const normHeat = (h: string | undefined) => (h || '').trim().toLowerCase();

const PMQCNotificationsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();
  const isAdmin = (profile?.role || '').toLowerCase().includes('admin');
  const isProductionPortal = location.pathname.startsWith('/production');
  const qcModulePath = isProductionPortal
    ? '/production/quality-control'
    : '/quality-control';
  const costModulePath = isProductionPortal
    ? '/production/cost-ledger'
    : '/cost-ledger';

  const [notifications, setNotifications] = useState<QCNotification[]>([]);
  const [qcEntries, setQcEntries] = useState<QualityControlEntry[]>([]);
  const [costEntries, setCostEntries] = useState<CostLedgerEntry[]>([]);
  const [approvedHeats, setApprovedHeats] = useState<Set<string>>(new Set());
  const [isLocked, setIsLocked] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'qc_entry' | 'cost_ledger'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Completed'>('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // QC Dialogs
  const [activeNotification, setActiveNotification] = useState<QCNotification | null>(null);
  const [enterDialogOpen, setEnterDialogOpen] = useState(false);
  const [selectedQC, setSelectedQC] = useState<QualityControlEntry | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Cost Ledger Dialog
  const [costDialogOpen, setCostDialogOpen] = useState(false);
  const [costInitialHeatNo, setCostInitialHeatNo] = useState<string | null>(null);
  const [editCostEntry, setEditCostEntry] = useState<CostLedgerEntry | null>(null);

  // Delete Notification Dialog & Admin Delete Lock
  const [deleteTarget, setDeleteTarget] = useState<QCNotification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteLocked, setDeleteLocked] = useState(true);
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlockProcessing, setUnlockProcessing] = useState(false);

  // Feedback
  const [snackbar, setSnackbar] = useState<{
    msg: string;
    actionLabel?: string;
    actionPath?: string;
  }>({ msg: '' });

  const fetchAllLinkedRecords = async () => {
    try {
      const [qcs, costs, fgData] = await Promise.all([
        fetchQualityControlEntries(),
        fetchCostLedger(),
        fetchFinishedGoods(),
      ]);
      setQcEntries(qcs);
      setCostEntries(costs);
      setApprovedHeats(
        new Set(fgData.filter((fg) => fg.manuallyApproved === true).map((fg) => fg.heatNo)),
      );
    } catch (err) {
      console.error('Failed to load linked records for notifications:', err);
      setError('Failed to load quality control and cost ledger status.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    await fetchAllLinkedRecords();
  };

  useEffect(() => {
    const unsubNotifs = subscribeActionNotifications(
      (items) => {
        setNotifications(items);
        setLoading(false);
      },
      () => {
        setError('Failed to subscribe to notifications.');
        setLoading(false);
      },
    );
    const unsubLock = subscribeToLockStatus((status) => setIsLocked(status));
    const unsubDeleteLock = subscribeToNotificationDeleteLock((locked) =>
      setDeleteLocked(locked),
    );

    void Promise.all([
      fetchQualityControlEntries(),
      fetchCostLedger(),
      fetchFinishedGoods(),
    ])
      .then(([qcs, costs, fgData]) => {
        setQcEntries(qcs);
        setCostEntries(costs);
        setApprovedHeats(
          new Set(fgData.filter((fg) => fg.manuallyApproved === true).map((fg) => fg.heatNo)),
        );
      })
      .catch((err) => {
        console.error('Failed to load linked records for notifications:', err);
        setError('Failed to load quality control and cost ledger status.');
      });

    return () => {
      unsubNotifs();
      unsubLock();
      unsubDeleteLock();
    };
  }, []);

  // Map QC & Cost Ledger records by id and normalized heatNo
  const qcLookup = useMemo(() => {
    const byHeat = new Map<string, QualityControlEntry>();
    const byId = new Map<string, QualityControlEntry>();
    qcEntries.forEach((qc) => {
      byId.set(qc.id, qc);
      const key = normHeat(qc.heatNo);
      if (key && !byHeat.has(key)) {
        byHeat.set(key, qc);
      }
    });
    return { byHeat, byId };
  }, [qcEntries]);

  const costLookup = useMemo(() => {
    const byHeat = new Map<string, CostLedgerEntry>();
    const byId = new Map<string, CostLedgerEntry>();
    costEntries.forEach((c) => {
      byId.set(c.id, c);
      const key = normHeat(c.heatNo);
      if (key && !byHeat.has(key)) {
        byHeat.set(key, c);
      }
    });
    return { byHeat, byId };
  }, [costEntries]);

  const getLinkedQC = (notif: QCNotification): QualityControlEntry | null => {
    if (notif.referenceId && qcLookup.byId.has(notif.referenceId)) {
      return qcLookup.byId.get(notif.referenceId) || null;
    }
    const key = normHeat(notif.heatNo);
    if (key && qcLookup.byHeat.has(key)) {
      return qcLookup.byHeat.get(key) || null;
    }
    return null;
  };

  const getLinkedCost = (notif: QCNotification): CostLedgerEntry | null => {
    if (notif.referenceId && costLookup.byId.has(notif.referenceId)) {
      return costLookup.byId.get(notif.referenceId) || null;
    }
    const key = normHeat(notif.heatNo);
    if (key && costLookup.byHeat.has(key)) {
      return costLookup.byHeat.get(key) || null;
    }
    return null;
  };

  const isPendingEntry = (notif: QCNotification): boolean => {
    if (notif.type === 'cost_ledger') {
      return !getLinkedCost(notif);
    }
    const linkedQC = getLinkedQC(notif);
    return !(linkedQC && linkedQC.supervisorSubmitted);
  };

  const totalCount = notifications.length;
  const pendingCount = useMemo(
    () => notifications.filter((n) => isPendingEntry(n)).length,
    [notifications, qcLookup, costLookup], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const completedCount = totalCount - pendingCount;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (typeFilter !== 'All' && n.type !== typeFilter) return false;

      const term = searchTerm.trim().toLowerCase();
      const searchMatch =
        !term ||
        n.heatNo?.toLowerCase().includes(term) ||
        n.alloyType?.toLowerCase().includes(term) ||
        n.message?.toLowerCase().includes(term) ||
        n.targetRole?.toLowerCase().includes(term);

      const pending = isPendingEntry(n);
      let statusMatch = true;
      if (statusFilter === 'Pending') statusMatch = pending;
      else if (statusFilter === 'Completed') statusMatch = !pending;

      let dateMatch = true;
      if (startDate || endDate) {
        const createdObj =
          n.createdAt instanceof Timestamp
            ? n.createdAt.toDate()
            : typeof (n.createdAt as { toDate?: () => Date } | undefined)?.toDate === 'function'
              ? (n.createdAt as { toDate: () => Date }).toDate()
              : null;
        if (createdObj) {
          if (startDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            if (createdObj < start) dateMatch = false;
          }
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (createdObj > end) dateMatch = false;
          }
        }
      }

      return searchMatch && statusMatch && dateMatch;
    });
  }, [notifications, searchTerm, typeFilter, statusFilter, startDate, endDate, qcLookup, costLookup]); // eslint-disable-line react-hooks/exhaustive-deps

  const formatDateParts = (
    ts: Timestamp | { toDate?: () => Date } | Date | string | number | null | undefined,
  ): { date: string; time: string } => {
    if (!ts) return { date: '—', time: '' };
    try {
      const d =
        ts instanceof Timestamp
          ? ts.toDate()
          : typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function'
            ? ts.toDate()
            : new Date(ts as Date | string | number);
      return {
        date: d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        time: d.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    } catch {
      return { date: '—', time: '' };
    }
  };

  const handleOpenEnterQC = (notif: QCNotification) => {
    setActiveNotification(notif);
    setEnterDialogOpen(true);
  };

  const handleQCSaved = async (heatNo: string) => {
    await fetchAllLinkedRecords();
    setSnackbar({
      msg: `Quality Control values submitted for Heat #${heatNo}.`,
      actionLabel: 'Review in QC',
      actionPath: qcModulePath,
    });
  };

  const handleOpenEnterCost = (notif: QCNotification) => {
    setEditCostEntry(null);
    setCostInitialHeatNo(notif.heatNo);
    setCostDialogOpen(true);
  };

  const handleOpenEditCost = (costEntry: CostLedgerEntry) => {
    setCostInitialHeatNo(null);
    setEditCostEntry(costEntry);
    setCostDialogOpen(true);
  };

  const handleSaveCostEntry = async (formData: CostLedgerFormData) => {
    if (isLocked && approvedHeats.has(formData.heatNo.trim())) {
      throw new Error(
        `Heat ${formData.heatNo} is already approved to Finished Goods and cannot be modified.`,
      );
    }
    if (editCostEntry) {
      await updateCostEntry(editCostEntry.id, formData);
    } else {
      const nextSerial =
        costEntries.length > 0
          ? Math.max(...costEntries.map((e) => e.serialNo || 0)) + 1
          : 1;
      await addCostEntry(formData, nextSerial);
    }
    await fetchAllLinkedRecords();
    setSnackbar({
      msg: `Cost Ledger entry saved for Heat #${formData.heatNo}.`,
      actionLabel: 'View Cost Ledger',
      actionPath: costModulePath,
    });
  };

  const handleDeleteNotification = async () => {
    if (!deleteTarget || deleteLocked) return;
    setDeleting(true);
    try {
      const targetToDelete = deleteTarget;
      const deletedHeatNo = targetToDelete.heatNo;
      const normTargetHeat = normHeat(deletedHeatNo);
      await deleteQCNotification(targetToDelete);
      setNotifications((prev) =>
        prev.filter(
          (n) =>
            n.id !== targetToDelete.id &&
            !(n.type === targetToDelete.type && normTargetHeat && normHeat(n.heatNo) === normTargetHeat),
        ),
      );
      setDeleteTarget(null);
      setSnackbar({
        msg: `Notification for Heat #${deletedHeatNo} deleted.`,
      });
    } catch (err) {
      console.error('Failed to delete notification:', err);
      setError('Failed to delete notification.');
    } finally {
      setDeleting(false);
    }
  };

  const handleLockButtonClick = async () => {
    if (!isAdmin) return;
    if (deleteLocked) {
      setUnlockPassword('');
      setUnlockError('');
      setUnlockDialogOpen(true);
    } else {
      try {
        await setNotificationDeleteLock(true);
        setSnackbar({ msg: 'Notification delete button locked.' });
      } catch (err) {
        console.error('Failed to lock notification delete:', err);
        setError('Failed to lock notification delete.');
      }
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setUnlockProcessing(true);
    setUnlockError('');
    try {
      const isValid = await verifyNotificationDeletePassword(unlockPassword);
      if (!isValid) {
        setUnlockError('Incorrect password. Enter ADMIN to unlock.');
        return;
      }
      await setNotificationDeleteLock(false);
      setUnlockDialogOpen(false);
      setUnlockPassword('');
      setSnackbar({ msg: 'Notification delete button unlocked.' });
    } catch (err) {
      console.error('Failed to unlock notification delete:', err);
      setUnlockError('Failed to unlock notification delete.');
    } finally {
      setUnlockProcessing(false);
    }
  };

  const handleViewQC = (qc: QualityControlEntry) => {
    setSelectedQC(qc);
    setViewDialogOpen(true);
  };

  const handleEditQC = (qc: QualityControlEntry) => {
    setSelectedQC(qc);
    setEditDialogOpen(true);
  };

  return (
    <Box className="space-y-6 text-slate-800 antialiased py-1">
      {/* Header */}
      <Box className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
            Notifications
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Enter first-time Quality Control and Cost Ledger values for pending heats
          </p>
        </div>
        <Box className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => navigate(qcModulePath)}
            variant="outlined"
            endIcon={<ArrowRight size={15} />}
            sx={{
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '13px',
              color: '#0F172A',
              borderColor: '#E2E8F0',
              backgroundColor: '#FFFFFF',
              '&:hover': { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
            }}
          >
            Quality Control
          </Button>
          <Button
            onClick={() => navigate(costModulePath)}
            variant="outlined"
            endIcon={<ArrowRight size={15} />}
            sx={{
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '13px',
              color: '#0F172A',
              borderColor: '#E2E8F0',
              backgroundColor: '#FFFFFF',
              '&:hover': { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
            }}
          >
            Cost Ledger
          </Button>
          {isAdmin && (
            <Button
              onClick={handleLockButtonClick}
              variant="outlined"
              startIcon={deleteLocked ? <Lock size={15} /> : <Unlock size={15} />}
              className={
                deleteLocked
                  ? 'text-rose-700 border-rose-200 bg-rose-50/70 hover:bg-rose-50'
                  : 'text-emerald-700 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50'
              }
            >
              {deleteLocked ? 'Delete Locked' : 'Delete Unlocked'}
            </Button>
          )}
          <Button
            onClick={handleRefresh}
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
            Refresh
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Notifications
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {totalCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Pending Entry
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Entries Completed
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {completedCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row flex-wrap gap-3 items-center">
          <TextField
            size="small"
            placeholder="Search Heat No, Alloy, Message..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:flex-1 min-w-[200px] bg-white"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={18} className="text-slate-400" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <FormControl size="small" className="w-full sm:w-44 bg-white">
            <InputLabel id="notif-type-filter-label">Type</InputLabel>
            <Select
              labelId="notif-type-filter-label"
              label="Type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'All' | 'qc_entry' | 'cost_ledger')
              }
            >
              <MenuItem value="All">All Types</MenuItem>
              <MenuItem value="qc_entry">Quality Control</MenuItem>
              <MenuItem value="cost_ledger">Cost Ledger</MenuItem>
            </Select>
          </FormControl>
          <TextField
            type="date"
            size="small"
            label="Start Date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full sm:w-40 bg-white"
          />
          <TextField
            type="date"
            size="small"
            label="End Date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full sm:w-40 bg-white"
          />
          <FormControl size="small" className="w-full sm:w-48 bg-white">
            <InputLabel id="notif-status-filter-label">Entry Status</InputLabel>
            <Select
              labelId="notif-status-filter-label"
              label="Entry Status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | 'Pending' | 'Completed')
              }
            >
              <MenuItem value="All">All Notifications</MenuItem>
              <MenuItem value="Pending">Pending Entry</MenuItem>
              <MenuItem value="Completed">Completed</MenuItem>
            </Select>
          </FormControl>
      </div>

      {/* Table */}
      <TableContainer
        component={Paper}
        className="shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200 rounded-2xl overflow-hidden bg-white"
        sx={{ overflowX: 'auto' }}
      >
        <Table
          sx={{
            minWidth: 1140,
            '& .MuiTableCell-root': {
              px: 2,
              py: 1.75,
              verticalAlign: 'middle',
            },
            '& .MuiTableCell-root:first-of-type': {
              pl: 3.5,
            },
            '& .MuiTableCell-root:last-of-type': {
              pr: 3.5,
            },
          }}
        >
          <TableHead className="bg-slate-50/90">
            <TableRow>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 140 }}>Created At</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 125 }}>Type</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 95 }}>Heat No</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 100 }}>Alloy Type</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 250 }}>Message</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 145 }}>Target Role</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" sx={{ minWidth: 215 }}>Status</TableCell>
              <TableCell className="text-[11px] font-bold uppercase tracking-wider text-slate-500" align="right" sx={{ minWidth: 225 }}>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Loading notifications...
                </TableCell>
              </TableRow>
            ) : filteredNotifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No notifications found matching filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredNotifications.map((notif) => {
                const isCost = notif.type === 'cost_ledger';
                const linkedQC = isCost ? null : getLinkedQC(notif);
                const linkedCost = isCost ? getLinkedCost(notif) : null;
                const hasSubmitted = isCost
                  ? Boolean(linkedCost)
                  : Boolean(linkedQC && linkedQC.supervisorSubmitted);
                const unread = !notif.isRead;
                const createdParts = formatDateParts(notif.createdAt);

                return (
                  <TableRow
                    key={notif.id}
                    className={`transition-colors ${
                      !hasSubmitted
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      <Box className="flex items-center gap-2">
                        {unread && (
                          <span
                            className="inline-block w-2 h-2 rounded-full bg-amber-500 flex-shrink-0"
                            title="Unread notification"
                          />
                        )}
                        <Box>
                          <div className="font-medium text-slate-700 leading-tight">{createdParts.date}</div>
                          {createdParts.time && (
                            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">{createdParts.time}</div>
                          )}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {isCost ? (
                        <Chip
                          label="Cost Ledger"
                          size="small"
                          className="bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200"
                        />
                      ) : (
                        <Chip
                          label="Quality Control"
                          size="small"
                          className="bg-slate-100 text-slate-800 font-semibold border border-slate-200"
                        />
                      )}
                    </TableCell>
                    <TableCell className="font-bold text-[#0F3D5E] whitespace-nowrap">
                      {notif.heatNo}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Chip
                        label={notif.alloyType || '—'}
                        size="small"
                        className="bg-slate-100 text-slate-800 border border-slate-200 font-semibold"
                      />
                    </TableCell>
                    <TableCell
                      className="text-slate-700"
                      sx={{ minWidth: 240, maxWidth: 320, lineHeight: 1.45, whiteSpace: 'normal' }}
                    >
                      {notif.message || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Chip
                        label={notif.targetRole || (isCost ? 'Production Manager' : 'Supervisor')}
                        size="small"
                        variant="outlined"
                        className="text-slate-600 border-slate-300 font-medium"
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {isCost ? (
                        linkedCost ? (
                          <Box className="flex items-center gap-1.5 whitespace-nowrap">
                            <Chip
                              label="Cost Entered"
                              size="small"
                              color="success"
                              icon={<CheckCircle2 size={14} />}
                            />
                            <Chip
                              label={`₹${(linkedCost.totalProductionCostPerKg || 0).toFixed(2)}/kg`}
                              size="small"
                              variant="outlined"
                              color="success"
                            />
                          </Box>
                        ) : (
                          <Chip
                            label="Awaiting Cost Entry"
                            size="small"
                            color="warning"
                            icon={<Clock size={14} />}
                          />
                        )
                      ) : hasSubmitted && linkedQC ? (
                        <Box className="flex items-center gap-1.5 whitespace-nowrap">
                          <Chip
                            label={`Entered (${linkedQC.overallStatus || 'PENDING'})`}
                            size="small"
                            color={linkedQC.overallStatus === 'PASS' ? 'success' : 'error'}
                            icon={<CheckCircle2 size={14} />}
                          />
                          {linkedQC.verified && (
                            <Chip
                              label="Approved"
                              size="small"
                              variant="outlined"
                              color="success"
                            />
                          )}
                        </Box>
                      ) : (
                        <Chip
                          label="Awaiting QC Entry"
                          size="small"
                          color="warning"
                          icon={<Clock size={14} />}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right" className="whitespace-nowrap">
                      <Box className="inline-flex items-center justify-end gap-2">
                        {isCost ? (
                          !linkedCost ? (
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<IndianRupee size={14} />}
                              onClick={() => handleOpenEnterCost(notif)}
                              sx={{
                                minWidth: 152,
                                px: 1.75,
                                py: 0.6,
                                fontSize: '0.75rem',
                                whiteSpace: 'nowrap',
                                borderRadius: '8px',
                                textTransform: 'none',
                                fontWeight: 600,
                                backgroundColor: '#0B0F17',
                                '&:hover': { backgroundColor: '#1E293B' },
                              }}
                            >
                              Enter Cost Values
                            </Button>
                          ) : (
                            !(isLocked && approvedHeats.has(linkedCost.heatNo)) && (
                              <Tooltip title="Edit Cost Entry">
                                <IconButton
                                  onClick={() => handleOpenEditCost(linkedCost)}
                                  size="small"
                                  className="text-amber-600"
                                >
                                  <Edit size={18} />
                                </IconButton>
                              </Tooltip>
                            )
                          )
                        ) : !hasSubmitted ? (
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<ShieldPlus size={14} />}
                            onClick={() => handleOpenEnterQC(notif)}
                            sx={{
                              minWidth: 152,
                              px: 1.75,
                              py: 0.6,
                              fontSize: '0.75rem',
                              whiteSpace: 'nowrap',
                              borderRadius: '8px',
                              textTransform: 'none',
                              fontWeight: 600,
                              backgroundColor: '#0B0F17',
                              '&:hover': { backgroundColor: '#1E293B' },
                            }}
                          >
                            Enter QC Values
                          </Button>
                        ) : (
                          linkedQC && (
                            <>
                              <Tooltip title="View QC Details">
                                <IconButton
                                  onClick={() => handleViewQC(linkedQC)}
                                  size="small"
                                  className="text-slate-600 hover:text-slate-900"
                                >
                                  <Eye size={17} />
                                </IconButton>
                              </Tooltip>
                              {!(isLocked && approvedHeats.has(linkedQC.heatNo)) && (
                                <Tooltip title="Edit QC Values">
                                  <IconButton
                                    onClick={() => handleEditQC(linkedQC)}
                                    size="small"
                                    className="text-amber-600"
                                  >
                                    <Edit size={18} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </>
                          )
                        )}
                        <Tooltip
                          title={
                            deleteLocked
                              ? 'Delete is locked by Admin'
                              : 'Delete Notification'
                          }
                        >
                          <span>
                            <IconButton
                              onClick={() => !deleteLocked && setDeleteTarget(notif)}
                              disabled={deleteLocked}
                              size="small"
                              className={deleteLocked ? 'text-slate-300' : 'text-rose-600'}
                            >
                              <Trash2 size={18} />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* First-Time QC Entry Dialog */}
      <EnterQCDialog
        open={enterDialogOpen}
        onClose={() => setEnterDialogOpen(false)}
        notification={activeNotification}
        onSaved={handleQCSaved}
      />

      {/* Cost Ledger Entry Dialog (from Cost Ledger notification) */}
      <CostEntryDialog
        open={costDialogOpen}
        onClose={() => {
          setCostDialogOpen(false);
          setCostInitialHeatNo(null);
          setEditCostEntry(null);
        }}
        onSave={handleSaveCostEntry}
        editEntry={editCostEntry}
        productionManager={isProductionPortal}
        existingCostLedgerEntries={costEntries}
        initialHeatNo={costInitialHeatNo}
      />

      {/* View Existing QC Dialog */}
      <Dialog
        open={viewDialogOpen}
        onClose={() => setViewDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px', border: '1px solid #E2E8F0' } }}
      >
        <DialogTitle className="font-bold text-slate-900 flex items-center justify-between">
          <span>QC Details - {selectedQC?.heatNo}</span>
          <IconButton onClick={() => setViewDialogOpen(false)} size="small" className="text-slate-400 hover:text-slate-700">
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
                    <Typography className="text-xs font-bold text-center">
                      {el.element}
                    </Typography>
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

      {/* Edit Existing QC Dialog */}
      <EditQCDialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        qcEntry={selectedQC}
        onSave={fetchAllLinkedRecords}
      />

      {/* Delete Notification Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle className="font-bold flex items-center gap-2 text-slate-800">
          <Trash2 className="text-rose-600" size={20} /> Delete Notification
        </DialogTitle>
        <DialogContent>
          <Typography className="text-slate-600 text-sm">
            Are you sure you want to delete this notification for Heat No{' '}
            <strong>{deleteTarget?.heatNo}</strong>? This only removes the notification and does not delete any submitted QC or Cost Ledger record.
          </Typography>
        </DialogContent>
        <DialogActions className="px-6 pb-4">
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteNotification}
            variant="contained"
            color="error"
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unlock Delete Password Dialog (Admin Only) */}
      <Dialog
        open={unlockDialogOpen}
        onClose={() => !unlockProcessing && setUnlockDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleUnlockSubmit}>
          <DialogTitle className="font-semibold flex items-center gap-2 text-slate-800">
            <Unlock className="text-emerald-600" size={20} /> Unlock Delete Notification
          </DialogTitle>
          <DialogContent>
            <Typography className="text-slate-600 text-sm mb-3">
              Enter the unlock password to enable the Delete Notification button.
            </Typography>
            {unlockError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {unlockError}
              </Alert>
            )}
            <TextField
              autoFocus
              label="Password"
              type="password"
              fullWidth
              size="small"
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              disabled={unlockProcessing}
            />
          </DialogContent>
          <DialogActions className="px-6 pb-4">
            <Button
              onClick={() => setUnlockDialogOpen(false)}
              disabled={unlockProcessing}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="success"
              disabled={unlockProcessing}
            >
              {unlockProcessing ? 'Verifying...' : 'Unlock'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Snackbar
        open={!!snackbar.msg}
        autoHideDuration={5000}
        onClose={() => setSnackbar({ msg: '' })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ msg: '' })}
          severity="success"
          variant="filled"
          action={
            snackbar.actionLabel && snackbar.actionPath ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => navigate(snackbar.actionPath!)}
              >
                {snackbar.actionLabel}
              </Button>
            ) : undefined
          }
        >
          {snackbar.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PMQCNotificationsPage;
