import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  CircularProgress,
  IconButton,
  Alert,
  Snackbar,
} from '@mui/material';
import { X } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useMaterials } from '../../../context/MaterialContext';
import { fetchWarehouseStockMap } from '../../warehouse/services/warehouse.service';
import { subscribeActiveAlloys } from '../../alloyMaster/services/alloyMaster.service';
import type { AlloyMaster } from '../../alloyMaster/types/alloyMaster.types';
import {
  subscribeFurnaces,
  subscribeOperators,
  ensureSupervisorExists,
  ensureFurnaceExists,
  ensureOperatorExists,
} from '../../generalSettings/services/generalSettings.service';
import type {
  FurnaceMasterEntry,
  OperatorMasterEntry,
} from '../../generalSettings/types/generalSettings.types';
import { getEmployees } from '../../employeeMaster/services/employeeService';
import {
  buildEmptyForm,
  calcTotalInput,
  calcEfficiency,
  calcEfficiencyStatus,
  format24To12Parts,
  parseTimeTo24,
  type ProductionLedgerFormData,
  type ProductionLedgerEntry,
  type ProductionMaterialEntry,
} from '../types/productionLedger.types';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (form: ProductionLedgerFormData) => Promise<void>;
  editEntry?: ProductionLedgerEntry | null;
  nextProductionId?: string;
}

const inputCls =
  'w-full h-10 px-3.5 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const ProductionEntryDialog = ({
  open,
  onClose,
  onSave,
  editEntry,
  nextProductionId = 'PRD-001',
}: Props) => {
  const { getByModule, loading: materialsLoading } = useMaterials();
  const activeMaterials = useMemo(() => getByModule('production'), [getByModule]);

  const [form, setForm] = useState<ProductionLedgerFormData>(() =>
    buildEmptyForm(activeMaterials, nextProductionId)
  );
  const [alloys, setAlloys] = useState<AlloyMaster[]>([]);
  const [alloysLoading, setAlloysLoading] = useState(false);
  const [supervisors, setSupervisors] = useState<{ id: string; name: string }[]>([]);
  const [furnaces, setFurnaces] = useState<FurnaceMasterEntry[]>([]);
  const [operators, setOperators] = useState<OperatorMasterEntry[]>([]);
  const [addingTarget, setAddingTarget] = useState<'supervisor' | 'furnace' | 'operator' | null>(null);
  const [quickAddValue, setQuickAddValue] = useState('');
  const [quickAdding, setQuickAdding] = useState(false);
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [stockLoading, setStockLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [stockToast, setStockToast] = useState<{ open: boolean; message: string }>({
    open: false,
    message: '',
  });

  useEffect(() => {
    if (!open) return;
    setAlloysLoading(true);
    const unsubAlloys = subscribeActiveAlloys((list) => {
      setAlloys(list);
      setAlloysLoading(false);
    });
    getEmployees()
      .then((list) => {
        setSupervisors(
          list
            .filter((e) => e.employeeType === 'Supervisor' && e.employmentStatus !== 'Inactive')
            .map((e) => ({ id: e.id || e.employeeId, name: e.fullName }))
        );
      })
      .catch(() => setSupervisors([]));
    const unsubFurnaces = subscribeFurnaces(setFurnaces);
    const unsubOperators = subscribeOperators(setOperators);
    return () => {
      unsubAlloys();
      unsubFurnaces();
      unsubOperators();
    };
  }, [open]);

  const handleQuickAddSave = async () => {
    const val = quickAddValue.trim();
    if (!val || !addingTarget) return;
    setQuickAdding(true);
    setError('');
    try {
      if (addingTarget === 'supervisor') {
        const saved = await ensureSupervisorExists(val);
        setField('supervisorName', saved);
      } else if (addingTarget === 'furnace') {
        const saved = await ensureFurnaceExists(val);
        setField('furnaceNo', saved);
      } else if (addingTarget === 'operator') {
        const saved = await ensureOperatorExists(val);
        setField('operatorName', saved);
      }
      setAddingTarget(null);
      setQuickAddValue('');
    } catch (err: any) {
      setError(err?.message ?? 'Failed to add entry to General Settings.');
    } finally {
      setQuickAdding(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const loadStock = async () => {
      setStockLoading(true);
      try {
        const map = await fetchWarehouseStockMap();
        if (!cancelled) setStockMap(map);
      } catch (err) {
        console.error('Failed to fetch warehouse stock:', err);
      } finally {
        if (!cancelled) setStockLoading(false);
      }
    };
    void loadStock();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    if (editEntry) {
      const dateStr =
        editEntry.date instanceof Timestamp
          ? editEntry.date.toDate().toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0];

      const mergedMaterials: ProductionMaterialEntry[] = activeMaterials.map((m) => {
        const saved = editEntry.materials?.find(
          (sm) =>
            sm.materialId === m.id ||
            sm.materialId === m.materialId ||
            sm.materialCode === m.materialCode
        );
        return {
          materialId: m.id,
          materialCode: m.materialCode,
          materialName: m.materialName,
          weightKg: saved ? (saved.weightKg ?? 0) : 0,
          efficiencyPercentage: m.efficiencyPercentage,
        };
      });

      setForm({
        productionId:
          editEntry.productionId ||
          (editEntry.serialNo
            ? `PRD-${String(editEntry.serialNo).padStart(3, '0')}`
            : nextProductionId),
        heatNo: editEntry.heatNo,
        date: dateStr,
        alloyType: editEntry.alloyType,
        supervisorName: editEntry.supervisorName ?? '',
        goodIngots: editEntry.goodIngots,
        badIngotsKg: editEntry.badIngotsKg ?? 0,
        totalPieces: editEntry.totalPieces ?? 0,
        noOfPieces: editEntry.noOfPieces ?? editEntry.totalPieces ?? 0,
        efficiencyStatus: editEntry.efficiencyStatus ?? '',
        remarks: editEntry.remarks ?? '',
        materials: mergedMaterials,
        furnaceNo: editEntry.furnaceNo ?? '',
        operatorName: editEntry.operatorName ?? '',
        shiftStartTime: parseTimeTo24(editEntry.shiftStartTime, editEntry.shiftStartPeriod),
        shiftStartPeriod: editEntry.shiftStartPeriod ?? 'AM',
        shiftEndTime: parseTimeTo24(editEntry.shiftEndTime, editEntry.shiftEndPeriod),
        shiftEndPeriod: editEntry.shiftEndPeriod ?? 'AM',
        expectedEfficiencyPercentage: editEntry.expectedEfficiencyPercentage ?? 90,
      });
    } else {
      setForm(buildEmptyForm(activeMaterials, nextProductionId));
    }
    setAddingTarget(null);
    setQuickAddValue('');
    setError('');
    setStockToast({ open: false, message: '' });
  }, [editEntry, open, nextProductionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (
    key: keyof Omit<ProductionLedgerFormData, 'materials'>,
    val: string | number
  ) => setForm((prev) => ({ ...prev, [key]: val }));

  const setMaterialWeight = (materialId: string, val: string) => {
    const weight = val === '' ? 0 : parseFloat(val) || 0;
    const targetMat = form.materials.find((m) => m.materialId === materialId);
    if (targetMat && !stockLoading) {
      const avail = getAvailableStock(targetMat);
      if (weight - avail > 0.0001) {
        setStockToast({
          open: true,
          message: `${targetMat.materialCode}: Entered quantity (${weight} Kg) exceeds warehouse available stock (${avail} Kg).`,
        });
      }
    }
    setForm((prev) => ({
      ...prev,
      materials: prev.materials.map((m) =>
        m.materialId === materialId ? { ...m, weightKg: weight } : m
      ),
    }));
  };

  const getAvailableStock = (mat: ProductionMaterialEntry): number => {
    const normCode = (mat.materialCode || '').trim().toUpperCase();
    const baseStock =
      stockMap[mat.materialId] !== undefined
        ? stockMap[mat.materialId]
        : stockMap[normCode] !== undefined
          ? stockMap[normCode]
          : 0;
    const prevUsed = editEntry
      ? (editEntry.materials?.find(
        (om) =>
          om.materialId === mat.materialId ||
          (om.materialCode || '').trim().toUpperCase() === normCode
      )?.weightKg ?? 0)
      : 0;
    return Number((baseStock + prevUsed).toFixed(2));
  };

  const visibleMaterials = useMemo(() => {
    if (stockLoading) return [];
    return form.materials.filter((mat) => {
      const avail = getAvailableStock(mat);
      const entered = Number(mat.weightKg) || 0;
      return avail > 0 || entered > 0;
    });
  }, [form.materials, stockMap, stockLoading, editEntry]); // eslint-disable-line react-hooks/exhaustive-deps

  const overStockMaterials = useMemo(() => {
    if (stockLoading) return [];
    return form.materials
      .map((mat) => {
        const avail = getAvailableStock(mat);
        const entered = Number(mat.weightKg) || 0;
        return { mat, avail, entered, exceeds: entered - avail > 0.0001 };
      })
      .filter((item) => item.exceeds);
  }, [form.materials, stockMap, stockLoading, editEntry]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalInput = calcTotalInput(form.materials);
  const efficiency = calcEfficiency(Number(form.goodIngots), totalInput);
  const expectedEff = Number(form.expectedEfficiencyPercentage) || 90;
  const computedEfficiencyStatus = calcEfficiencyStatus(
    efficiency,
    totalInput,
    Number(form.goodIngots),
    expectedEff
  );

  useEffect(() => {
    setForm((prev) =>
      prev.efficiencyStatus === computedEfficiencyStatus
        ? prev
        : { ...prev, efficiencyStatus: computedEfficiencyStatus }
    );
  }, [computedEfficiencyStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.heatNo.trim()) return setError('Heat No is required.');
    if (!form.alloyType.trim()) return setError('Alloy Type is required.');
    if (!form.furnaceNo.trim()) return setError('Furnace No is required.');
    if (!form.operatorName.trim()) return setError('Operator Name is required.');
    if (!form.shiftStartTime.trim() || !form.shiftEndTime.trim()) {
      return setError('Shift start and end times are required.');
    }
    if (Number(form.expectedEfficiencyPercentage) <= 0) {
      return setError('Expected efficiency percentage must be positive.');
    }
    if (overStockMaterials.length > 0) {
      const list = overStockMaterials
        .map((o) => `${o.mat.materialCode} (${o.entered} Kg > ${o.avail} Kg available)`)
        .join(', ');
      const msg = `Insufficient warehouse stock for: ${list}`;
      setStockToast({ open: true, message: msg });
      return setError(msg);
    }

    const startParts = format24To12Parts(form.shiftStartTime);
    const endParts = format24To12Parts(form.shiftEndTime);

    setSaving(true);
    try {
      await onSave({
        ...form,
        shiftStartTime: startParts.time12,
        shiftStartPeriod: startParts.period,
        shiftEndTime: endParts.time12,
        shiftEndPeriod: endParts.period,
        efficiencyStatus: computedEfficiencyStatus,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="lg"
      fullWidth
      disableRestoreFocus
      slotProps={{
        paper: {
          sx: {
            borderRadius: '18px',
            bgcolor: '#F8FAFC',
            maxHeight: '94vh',
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Clean White Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">
            {editEntry ? `Edit Production Entry — ${editEntry.heatNo}` : 'Add Production Entry'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Record furnace heat, raw material charge weights, and ingot output.
          </p>
        </div>

        <IconButton
          size="small"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          sx={{
            color: '#64748B',
            border: '1px solid #E2E8F0',
            width: 32,
            height: 32,
            '&:hover': { bgcolor: '#F8FAFC', color: '#0F172A' },
          }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden flex-1">
        <DialogContent sx={{ p: { xs: 2, md: 3 }, overflowY: 'auto' }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }}>
              {error}
            </Alert>
          )}

          <div className="flex flex-col gap-5">
            {/* ── Section 1 — Heat & Shift Details ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 1 — Heat &amp; Shift Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className={labelCls}>Production ID</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      Auto
                    </span>
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={form.productionId}
                    className={`${inputCls} font-mono font-bold text-[#0F3D5E] bg-slate-50 cursor-default`}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Heat No <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus={!editEntry}
                    placeholder="e.g. H-408"
                    value={form.heatNo}
                    onChange={(e) => setField('heatNo', e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Date <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setField('date', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Alloy Type <span className="text-rose-500">*</span>
                  </span>
                  <select
                    required
                    value={form.alloyType}
                    onChange={(e) => setField('alloyType', e.target.value)}
                    disabled={alloysLoading}
                    className={inputCls}
                  >
                    <option value="">
                      {alloysLoading
                        ? 'Loading alloys...'
                        : alloys.length === 0
                          ? 'No active alloys in Alloy Master'
                          : 'Select Alloy Type'}
                    </option>
                    {alloys.map((a) => (
                      <option key={a.id} value={a.alloyCode}>
                        {a.alloyCode} — {a.alloyName}
                      </option>
                    ))}
                    {form.alloyType &&
                      !alloys.some(
                        (a) => a.alloyCode.toUpperCase() === form.alloyType.toUpperCase()
                      ) && <option value={form.alloyType}>{form.alloyType}</option>}
                  </select>
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>Supervisor Name</span>
                  {addingTarget === 'supervisor' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Enter supervisor name"
                        value={quickAddValue}
                        onChange={(e) => setQuickAddValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleQuickAddSave();
                          } else if (e.key === 'Escape') {
                            setAddingTarget(null);
                            setQuickAddValue('');
                          }
                        }}
                        className={inputCls}
                      />
                      <button
                        type="button"
                        disabled={quickAdding || !quickAddValue.trim()}
                        onClick={() => void handleQuickAddSave()}
                        className="h-10 px-3 rounded-[10px] bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {quickAdding ? '...' : 'Add'}
                      </button>
                      <button
                        type="button"
                        disabled={quickAdding}
                        onClick={() => {
                          setAddingTarget(null);
                          setQuickAddValue('');
                        }}
                        className="h-10 px-2.5 rounded-[10px] border border-slate-200 bg-white text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
                        title="Cancel"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={form.supervisorName}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW__') {
                          setAddingTarget('supervisor');
                          setQuickAddValue('');
                        } else {
                          setField('supervisorName', e.target.value);
                        }
                      }}
                      className={inputCls}
                    >
                      <option value="">Optional — Select Supervisor</option>
                      {supervisors.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      {form.supervisorName &&
                        !supervisors.some(
                          (s) => s.name.toLowerCase() === form.supervisorName.toLowerCase()
                        ) && <option value={form.supervisorName}>{form.supervisorName}</option>}
                      <option value="__ADD_NEW__">+ Add New Supervisor...</option>
                    </select>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Furnace No <span className="text-rose-500">*</span>
                  </span>
                  {addingTarget === 'furnace' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        placeholder="e.g. F-01"
                        value={quickAddValue}
                        onChange={(e) => setQuickAddValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleQuickAddSave();
                          } else if (e.key === 'Escape') {
                            setAddingTarget(null);
                            setQuickAddValue('');
                          }
                        }}
                        className={inputCls}
                      />
                      <button
                        type="button"
                        disabled={quickAdding || !quickAddValue.trim()}
                        onClick={() => void handleQuickAddSave()}
                        className="h-10 px-3 rounded-[10px] bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {quickAdding ? '...' : 'Add'}
                      </button>
                      <button
                        type="button"
                        disabled={quickAdding}
                        onClick={() => {
                          setAddingTarget(null);
                          setQuickAddValue('');
                        }}
                        className="h-10 px-2.5 rounded-[10px] border border-slate-200 bg-white text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
                        title="Cancel"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={form.furnaceNo}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW__') {
                          setAddingTarget('furnace');
                          setQuickAddValue('');
                        } else {
                          setField('furnaceNo', e.target.value);
                        }
                      }}
                      className={inputCls}
                    >
                      <option value="">Select Furnace No</option>
                      {furnaces.map((f) => (
                        <option key={f.id} value={f.furnaceNo}>
                          {f.furnaceNo}
                          {f.description ? ` — ${f.description}` : ''}
                        </option>
                      ))}
                      {form.furnaceNo &&
                        !furnaces.some(
                          (f) => f.furnaceNo.toLowerCase() === form.furnaceNo.toLowerCase()
                        ) && <option value={form.furnaceNo}>{form.furnaceNo}</option>}
                      <option value="__ADD_NEW__">+ Add New Furnace No...</option>
                    </select>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Operator Name <span className="text-rose-500">*</span>
                  </span>
                  {addingTarget === 'operator' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Enter operator name"
                        value={quickAddValue}
                        onChange={(e) => setQuickAddValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleQuickAddSave();
                          } else if (e.key === 'Escape') {
                            setAddingTarget(null);
                            setQuickAddValue('');
                          }
                        }}
                        className={inputCls}
                      />
                      <button
                        type="button"
                        disabled={quickAdding || !quickAddValue.trim()}
                        onClick={() => void handleQuickAddSave()}
                        className="h-10 px-3 rounded-[10px] bg-[#0B0F17] text-white text-xs font-semibold hover:bg-[#1E293B] disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {quickAdding ? '...' : 'Add'}
                      </button>
                      <button
                        type="button"
                        disabled={quickAdding}
                        onClick={() => {
                          setAddingTarget(null);
                          setQuickAddValue('');
                        }}
                        className="h-10 px-2.5 rounded-[10px] border border-slate-200 bg-white text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
                        title="Cancel"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={form.operatorName}
                      onChange={(e) => {
                        if (e.target.value === '__ADD_NEW__') {
                          setAddingTarget('operator');
                          setQuickAddValue('');
                        } else {
                          setField('operatorName', e.target.value);
                        }
                      }}
                      className={inputCls}
                    >
                      <option value="">Select Operator Name</option>
                      {operators.map((o) => (
                        <option key={o.id} value={o.name}>
                          {o.name}
                        </option>
                      ))}
                      {form.operatorName &&
                        !operators.some(
                          (o) => o.name.toLowerCase() === form.operatorName.toLowerCase()
                        ) && <option value={form.operatorName}>{form.operatorName}</option>}
                      <option value="__ADD_NEW__">+ Add New Operator...</option>
                    </select>
                  )}
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Expected Efficiency % <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={form.expectedEfficiencyPercentage}
                    onChange={(e) =>
                      setField('expectedEfficiencyPercentage', parseFloat(e.target.value) || 0)
                    }
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className={labelCls}>
                      Start Time <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-[10px] font-medium text-slate-400">Auto</span>
                  </span>
                  <input
                    type="time"
                    required
                    value={form.shiftStartTime}
                    onChange={(e) => setField('shiftStartTime', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    End Time <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="time"
                    required
                    value={form.shiftEndTime}
                    onChange={(e) => setField('shiftEndTime', e.target.value)}
                    className={inputCls}
                  />
                </label>
              </div>
            </section>

            {/* ── Section 2 — Raw Materials Input ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                <h3 className="text-[14px] font-bold text-[#0F3D5E]">
                  Section 2 — Raw Materials Charge (Kg)
                </h3>
                <span className="text-xs font-semibold text-slate-500">
                  {stockLoading ? 'Fetching warehouse stock...' : `${visibleMaterials.length} available in warehouse`}
                </span>
              </div>

              {materialsLoading || stockLoading ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  Loading available raw materials from Warehouse...
                </div>
              ) : visibleMaterials.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                  No raw materials with available stock in Warehouse.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {visibleMaterials.map((mat) => {
                    const avail = getAvailableStock(mat);
                    const entered = Number(mat.weightKg) || 0;
                    const exceeds = !stockLoading && entered - avail > 0.0001;

                    return (
                      <div key={mat.materialId} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className={labelCls}>{mat.materialCode}</span>
                          <span
                            className={`text-[10.5px] font-semibold ${exceeds
                              ? 'text-rose-600'
                              : avail <= 0
                                ? 'text-amber-600'
                                : 'text-slate-400'
                              }`}
                          >
                            {stockLoading ? '...' : `Avail: ${avail.toLocaleString()} Kg`}
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="0"
                            value={mat.weightKg === 0 ? '' : mat.weightKg}
                            onChange={(e) => setMaterialWeight(mat.materialId, e.target.value)}
                            className={`${inputCls} pr-9 text-right ${exceeds ? 'border-rose-400 focus:border-rose-600' : ''
                              }`}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                            Kg
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 truncate">
                          {mat.materialName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ── Section 3 — Output & Summary ── */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-[14px] font-bold text-[#0F3D5E] pb-3 mb-4 border-b border-slate-100">
                Section 3 — Output &amp; Efficiency Summary
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Good Ingots (Kg) <span className="text-rose-500">*</span>
                  </span>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0"
                      value={form.goodIngots === 0 ? '' : form.goodIngots}
                      onChange={(e) => setField('goodIngots', parseFloat(e.target.value) || 0)}
                      className={`${inputCls} pr-9 text-right`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-emerald-600 pointer-events-none">
                      Kg
                    </span>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Bad Ingots (Kg)</span>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0"
                      value={form.badIngotsKg === 0 ? '' : form.badIngotsKg}
                      onChange={(e) => setField('badIngotsKg', parseFloat(e.target.value) || 0)}
                      className={`${inputCls} pr-9 text-right`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-rose-600 pointer-events-none">
                      Kg
                    </span>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>No. of Pieces</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.noOfPieces === 0 ? '' : form.noOfPieces}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 0;
                      setForm((prev) => ({ ...prev, noOfPieces: val, totalPieces: val }));
                    }}
                    className={`${inputCls} text-right`}
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className={labelCls}>Efficiency Status</span>
                    <span className="text-[10px] font-medium text-slate-400">Auto</span>
                  </span>
                  <div
                    className={`h-10 px-3 rounded-[10px] border flex items-center justify-between text-[13px] font-bold ${computedEfficiencyStatus === 'Good'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : computedEfficiencyStatus === 'Normal'
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : computedEfficiencyStatus === 'Poor'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                  >
                    <span>{computedEfficiencyStatus || 'Pending'}</span>
                    <span className="text-[10px] font-medium opacity-75">≥{expectedEff}% Good</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>Total Input</span>
                  <div className="h-10 px-3 rounded-[10px] border border-slate-200 bg-slate-50 flex items-center justify-end text-[13px] font-bold text-slate-900">
                    {totalInput.toLocaleString()} Kg
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className={labelCls}>Actual Efficiency</span>
                  <div
                    className={`h-10 px-3 rounded-[10px] border flex items-center justify-end text-[13px] font-bold ${efficiency >= 90
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : efficiency >= 75
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                  >
                    {efficiency}%
                  </div>
                </div>

                <label className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-6">
                  <span className={labelCls}>Remarks</span>
                  <textarea
                    rows={2}
                    placeholder="Optional notes about this production run..."
                    value={form.remarks}
                    onChange={(e) => setField('remarks', e.target.value)}
                    className="w-full p-3 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                  />
                </label>
              </div>
            </section>
          </div>
        </DialogContent>

        {/* Sticky White Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>
              Total Input: <strong className="text-slate-900">{totalInput.toLocaleString()} Kg</strong>
            </span>
            <span>
              Good Ingots:{' '}
              <strong className="text-emerald-700">
                {Number(form.goodIngots).toLocaleString()} Kg
              </strong>
            </span>
            <span>
              Efficiency: <strong className="text-slate-900">{efficiency}%</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <Button variant="outlined" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? (
                <CircularProgress size={16} color="inherit" />
              ) : editEntry ? (
                'Update Entry'
              ) : (
                'Add Entry'
              )}
            </Button>
          </div>
        </div>
      </form>

      <Snackbar
        open={stockToast.open}
        autoHideDuration={4000}
        onClose={() => setStockToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ zIndex: 1600 }}
      >
        <Alert
          onClose={() => setStockToast((p) => ({ ...p, open: false }))}
          severity="error"
          variant="filled"
          sx={{ width: '100%', bgcolor: '#DC2626', color: '#FFFFFF', fontWeight: 600 }}
        >
          {stockToast.message}
        </Alert>
      </Snackbar>
    </Dialog>
  );
};

export default ProductionEntryDialog;
