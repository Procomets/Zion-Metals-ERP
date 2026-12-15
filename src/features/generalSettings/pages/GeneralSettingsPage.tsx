import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tooltip,
  Alert,
  Box,
  Typography,
} from '@mui/material';
import {
  Plus,
  Search,
  UserCheck,
  Flame,
  UserCog,
  Phone,
  Maximize2,
  Minimize2,
  X,
  AlertTriangle,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { TaxIssueSettingsForm } from '../components/TaxIssueSettingsForm';
import { useAuth } from '../../../context/AuthContext';
import type {
  SupervisorMasterEntry,
  FurnaceMasterEntry,
  OperatorMasterEntry,
} from '../types/generalSettings.types';
import {
  subscribeSupervisors,
  addSupervisor,
  updateSupervisor,
  deleteSupervisor,
  subscribeFurnaces,
  addFurnace,
  updateFurnace,
  deleteFurnace,
  subscribeOperators,
  addOperator,
  updateOperator,
  deleteOperator,
} from '../services/generalSettings.service';

type SettingsTab = 'supervisors' | 'furnaces' | 'operators' | 'taxIssue';

const TAB_CONFIG: Record<
  SettingsTab,
  {
    navLabel: string;
    title: string;
    subtitle: string;
    addLabel: string;
    searchPlaceholder: string;
    primaryColLabel: string;
    secondaryColLabel: string;
    primaryFieldLabel: string;
    secondaryFieldLabel: string;
    primaryPlaceholder: string;
    secondaryPlaceholder: string;
    totalLabel: string;
    emptyText: string;
  }
> = {
  supervisors: {
    navLabel: 'Supervisor Master',
    title: 'Supervisor Master',
    subtitle:
      'Maintain supervisor names and contact numbers. Available in alphabetical order across Production Ledger dropdowns.',
    addLabel: 'Add Supervisor',
    searchPlaceholder: 'Search supervisor name or contact no...',
    primaryColLabel: 'SUPERVISOR NAME',
    secondaryColLabel: 'CONTACT NO.',
    primaryFieldLabel: 'Supervisor Name',
    secondaryFieldLabel: 'Contact No.',
    primaryPlaceholder: 'e.g. Rajesh Kumar',
    secondaryPlaceholder: 'e.g. 9876543210 (Optional)',
    totalLabel: 'TOTAL SUPERVISORS',
    emptyText: 'No supervisors found. Click "+ Add Supervisor" to create one.',
  },
  furnaces: {
    navLabel: 'Furnace Master',
    title: 'Furnace Master',
    subtitle:
      'Maintain furnace numbers and specifications. Available in alphabetical order across Production Ledger dropdowns.',
    addLabel: 'Add Furnace',
    searchPlaceholder: 'Search furnace number or description...',
    primaryColLabel: 'FURNACE NO.',
    secondaryColLabel: 'DESCRIPTION / CAPACITY',
    primaryFieldLabel: 'Furnace No',
    secondaryFieldLabel: 'Description / Capacity',
    primaryPlaceholder: 'e.g. F-01',
    secondaryPlaceholder: 'e.g. 2 Ton Induction Furnace (Optional)',
    totalLabel: 'TOTAL FURNACES',
    emptyText: 'No furnaces found. Click "+ Add Furnace" to create one.',
  },
  operators: {
    navLabel: 'Operator Master',
    title: 'Operator Master',
    subtitle:
      'Maintain furnace operator names and contact numbers. Available in alphabetical order across Production Ledger dropdowns.',
    addLabel: 'Add Operator',
    searchPlaceholder: 'Search operator name or contact no...',
    primaryColLabel: 'OPERATOR NAME',
    secondaryColLabel: 'CONTACT NO.',
    primaryFieldLabel: 'Operator Name',
    secondaryFieldLabel: 'Contact No.',
    primaryPlaceholder: 'e.g. Suresh',
    secondaryPlaceholder: 'e.g. 9876543210 (Optional)',
    totalLabel: 'TOTAL OPERATORS',
    emptyText: 'No operators found. Click "+ Add Operator" to create one.',
  },
  taxIssue: {
    navLabel: 'Tax & Issue Settings',
    title: 'Tax & Issue Settings',
    subtitle:
      'Issuer business profile, GST credentials, remittance bank details, and default GST tax rates',
    addLabel: '',
    searchPlaceholder: '',
    primaryColLabel: '',
    secondaryColLabel: '',
    primaryFieldLabel: '',
    secondaryFieldLabel: '',
    primaryPlaceholder: '',
    secondaryPlaceholder: '',
    totalLabel: '',
    emptyText: '',
  },
};

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900';

const GeneralSettingsPage = () => {
  const { canEditModule, canDeleteModule } = useAuth();
  const canEdit = canEditModule('generalSettings');
  const canDelete = canDeleteModule('generalSettings');

  const [searchParams, setSearchParams] = useSearchParams();
  const resolveTab = (raw: string | null): SettingsTab => {
    const val = (raw || '').toLowerCase();
    if (val === 'furnaces' || val === 'furnace') return 'furnaces';
    if (val === 'operators' || val === 'operator') return 'operators';
    if (val === 'taxissue' || val === 'tax' || val === 'invoice') return 'taxIssue';
    return 'supervisors';
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    resolveTab(searchParams.get('tab'))
  );
  const [search, setSearch] = useState('');
  const [tableMaximized, setTableMaximized] = useState(false);

  const [supervisors, setSupervisors] = useState<SupervisorMasterEntry[]>([]);
  const [furnaces, setFurnaces] = useState<FurnaceMasterEntry[]>([]);
  const [operators, setOperators] = useState<OperatorMasterEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [primaryVal, setPrimaryVal] = useState('');
  const [secondaryVal, setSecondaryVal] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const resolved = resolveTab(searchParams.get('tab'));
    if (resolved !== activeTab) setActiveTab(resolved);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true);
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 3) setLoading(false);
    };

    const unsubSup = subscribeSupervisors(
      (list) => {
        setSupervisors(list);
        markReady();
      },
      () => markReady()
    );
    const unsubFur = subscribeFurnaces(
      (list) => {
        setFurnaces(list);
        markReady();
      },
      () => markReady()
    );
    const unsubOp = subscribeOperators(
      (list) => {
        setOperators(list);
        markReady();
      },
      () => markReady()
    );

    return () => {
      unsubSup();
      unsubFur();
      unsubOp();
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleSelectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearch('');
    setSearchParams({ tab });
  };

  const cfg = TAB_CONFIG[activeTab];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (activeTab === 'supervisors') {
      return supervisors
        .filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            (s.contactNo || '').toLowerCase().includes(q)
        )
        .map((s) => ({ id: s.id, primary: s.name, secondary: s.contactNo || '' }));
    }
    if (activeTab === 'furnaces') {
      return furnaces
        .filter(
          (f) =>
            !q ||
            f.furnaceNo.toLowerCase().includes(q) ||
            (f.description || '').toLowerCase().includes(q)
        )
        .map((f) => ({ id: f.id, primary: f.furnaceNo, secondary: f.description || '' }));
    }
    return operators
      .filter(
        (o) =>
          !q ||
          o.name.toLowerCase().includes(q) ||
          (o.contactNo || '').toLowerCase().includes(q)
      )
      .map((o) => ({ id: o.id, primary: o.name, secondary: o.contactNo || '' }));
  }, [activeTab, search, supervisors, furnaces, operators]);

  const openAdd = () => {
    setEditId(null);
    setPrimaryVal('');
    setSecondaryVal('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (row: { id: string; primary: string; secondary: string }) => {
    setEditId(row.id);
    setPrimaryVal(row.primary);
    setSecondaryVal(row.secondary);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!primaryVal.trim()) {
      setFormError(`${cfg.primaryFieldLabel} is required.`);
      return;
    }

    setSaving(true);
    try {
      if (activeTab === 'supervisors') {
        if (editId) {
          await updateSupervisor(editId, { name: primaryVal, contactNo: secondaryVal });
          showToast(`Supervisor "${primaryVal.trim()}" updated.`);
        } else {
          const added = await addSupervisor(primaryVal, secondaryVal);
          showToast(`Supervisor "${added.name}" added.`);
        }
      } else if (activeTab === 'furnaces') {
        if (editId) {
          await updateFurnace(editId, { furnaceNo: primaryVal, description: secondaryVal });
          showToast(`Furnace "${primaryVal.trim().toUpperCase()}" updated.`);
        } else {
          const added = await addFurnace(primaryVal, secondaryVal);
          showToast(`Furnace "${added.furnaceNo}" added.`);
        }
      } else {
        if (editId) {
          await updateOperator(editId, { name: primaryVal, contactNo: secondaryVal });
          showToast(`Operator "${primaryVal.trim()}" updated.`);
        } else {
          const added = await addOperator(primaryVal, secondaryVal);
          showToast(`Operator "${added.name}" added.`);
        }
      }
      setModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (activeTab === 'supervisors') await deleteSupervisor(deleteTarget.id);
      else if (activeTab === 'furnaces') await deleteFurnace(deleteTarget.id);
      else await deleteOperator(deleteTarget.id);
      showToast(`"${deleteTarget.label}" deleted.`);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const navItems: { key: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { key: 'supervisors', label: 'Supervisor Master', icon: <UserCheck size={16} /> },
    { key: 'furnaces', label: 'Furnace Master', icon: <Flame size={16} /> },
    { key: 'operators', label: 'Operator Master', icon: <UserCog size={16} /> },
    { key: 'taxIssue', label: 'Tax & Issue Settings', icon: <FileText size={16} /> },
  ];

  return (
    <div>
      {toast && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 2-Column Layout matching ERP General Settings design */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Sub-Navigation Card (sticks to top on scroll while keeping 2-column alignment) */}
        <aside className="w-full lg:w-64 shrink-0 bg-white rounded-2xl border border-slate-200 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:sticky lg:top-[84px] self-start z-10">
          <nav className="flex lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectTab(item.key)}
                  className={`w-auto lg:w-full shrink-0 whitespace-nowrap flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-[13px] font-semibold transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[#0B0F17] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Master Panel */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {activeTab === 'taxIssue' ? (
            <TaxIssueSettingsForm canEdit={canEdit} />
          ) : (
            <>
          {/* Master Header Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="m-0 text-[20px] font-bold text-[#0F3D5E] tracking-tight flex items-center gap-2">
                {activeTab === 'supervisors' && <UserCheck size={20} />}
                {activeTab === 'furnaces' && <Flame size={20} />}
                {activeTab === 'operators' && <UserCog size={20} />}
                <span>{cfg.title}</span>
              </h1>
              <p className="text-[12.5px] text-slate-500 mt-0.5">{cfg.subtitle}</p>
            </div>

            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={openAdd}
                sx={{
                  height: 40,
                  px: 2.25,
                  fontSize: '0.82rem',
                  borderRadius: '10px',
                  bgcolor: '#0B0F17',
                  color: '#FFFFFF',
                  '&:hover': { bgcolor: '#1E293B' },
                  flexShrink: 0,
                }}
              >
                {cfg.addLabel}
              </Button>
            )}
          </div>

          {/* Search Bar Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search
                size={15}
                className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={cfg.searchPlaceholder}
                className="w-full h-10 pl-10 pr-3.5 text-[13px] border border-slate-200 rounded-[10px] bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>
            <span className="text-xs font-medium text-slate-400">
              Sorted alphabetically (A–Z)
            </span>
          </div>

          {tableMaximized && (
            <div
              onClick={() => setTableMaximized(false)}
              className="fixed inset-0 bg-black/50 z-[1290]"
            />
          )}

          {/* Gridded Table Card */}
          <div
            className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col"
            style={
              tableMaximized
                ? {
                    position: 'fixed',
                    top: '4vh',
                    left: '4vw',
                    width: '92vw',
                    height: '92vh',
                    zIndex: 1300,
                  }
                : undefined
            }
          >
            {tableMaximized && (
              <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-white">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-[15px] font-bold text-slate-900">{cfg.title}</h2>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {rows.length}
                  </span>
                </div>
                <IconButton
                  size="small"
                  onClick={() => setTableMaximized(false)}
                  sx={{ color: '#64748B' }}
                >
                  <X size={16} />
                </IconButton>
              </div>
            )}

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50/90 border-b border-slate-200">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D5E]">
                    <th className="py-3 px-4 w-16 text-center border-r border-slate-200">
                      S.NO
                    </th>
                    <th className="py-3 px-4 border-r border-slate-200">
                      {cfg.primaryColLabel}
                    </th>
                    <th className="py-3 px-4 border-r border-slate-200">
                      {cfg.secondaryColLabel}
                    </th>
                    <th className="py-3 px-4 w-48">
                      <div className="flex items-center justify-between">
                        <span>ACTIONS</span>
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
                </thead>
                <tbody className="divide-y divide-slate-200 text-[13px]">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400">
                        Loading records...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400">
                        {cfg.emptyText}
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 text-center font-mono text-xs text-slate-500 border-r border-slate-200">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 border-r border-slate-200">
                          {row.primary}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-mono text-xs border-r border-slate-200">
                          {row.secondary ? (
                            activeTab === 'furnaces' ? (
                              <span>{row.secondary}</span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <Phone size={12} className="text-slate-400" />
                                {row.secondary}
                              </span>
                            )
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(row)}
                                className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({ id: row.id, label: row.primary })
                                }
                                className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                            {!canEdit && !canDelete && (
                              <span className="text-xs text-slate-400">View Only</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200">
                  <tr>
                    <td
                      colSpan={3}
                      className="py-2.5 px-4 text-[11px] font-bold uppercase tracking-wider text-[#0F3D5E] border-r border-slate-200 font-mono"
                    >
                      {cfg.totalLabel} ({rows.length})
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 font-mono">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', border: '1px solid #E2E8F0' },
          },
        }}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-slate-900">
            {editId ? `Edit ${cfg.primaryFieldLabel}` : cfg.addLabel}
          </h3>
          <IconButton
            size="small"
            onClick={() => !saving && setModalOpen(false)}
            sx={{ color: '#64748B' }}
          >
            <X size={16} />
          </IconButton>
        </div>

        <form onSubmit={handleSave}>
          <DialogContent sx={{ p: 2.5 }} className="space-y-4">
            {formError && <Alert severity="error">{formError}</Alert>}

            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                {cfg.primaryFieldLabel} <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                autoFocus
                required
                placeholder={cfg.primaryPlaceholder}
                value={primaryVal}
                onChange={(e) => setPrimaryVal(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                {cfg.secondaryFieldLabel}
              </span>
              <input
                type="text"
                placeholder={cfg.secondaryPlaceholder}
                value={secondaryVal}
                onChange={(e) => setSecondaryVal(e.target.value)}
                className={inputCls}
              />
            </label>
          </DialogContent>

          <DialogActions sx={{ px: 2.5, pb: 2.5, gap: 1 }}>
            <Button
              variant="outlined"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{
                bgcolor: '#0B0F17',
                '&:hover': { bgcolor: '#1E293B' },
              }}
            >
              {saving ? (
                <CircularProgress size={16} color="inherit" />
              ) : editId ? (
                'Save Changes'
              ) : (
                cfg.addLabel
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '16px', border: '1px solid #E2E8F0' },
          },
        }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box sx={{ p: 1, bgcolor: '#FEF2F2', borderRadius: 1.5, display: 'flex' }}>
            <AlertTriangle size={18} color="#DC2626" />
          </Box>
          <Typography sx={{ fontWeight: 700 }}>Delete Record?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', lineHeight: 1.6 }}>
            Permanently remove{' '}
            <strong style={{ color: '#0F172A' }}>{deleteTarget?.label}</strong> from{' '}
            {cfg.title}?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            variant="outlined"
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmDelete}
            variant="contained"
            color="error"
            disabled={deleting}
            sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}
          >
            {deleting ? <CircularProgress size={14} sx={{ color: '#fff' }} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default GeneralSettingsPage;
