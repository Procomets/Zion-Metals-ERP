import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  CircularProgress,
  IconButton,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import { X, RefreshCw } from 'lucide-react';
import {
  buildEmptyCostForm,
  calculateTotals,
  type CostLedgerFormData,
  type CostLedgerEntry,
} from '../types/costLedger.types';
import { fetchProductionHeats } from '../services/costLedger.service';
import { fetchQualityControlEntries } from '../../qualityControl/services/qualityControl.service';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';
import { useMaterials } from '../../../context/MaterialContext';
import { Timestamp } from 'firebase/firestore';
import { subscribeActiveAlloys } from '../../alloyMaster/services/alloyMaster.service';
import type { AlloyMaster } from '../../alloyMaster/types/alloyMaster.types';
import { useAuth } from '../../../context/AuthContext';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (form: CostLedgerFormData) => Promise<void>;
  editEntry?: CostLedgerEntry | null;
  productionManager?: boolean;
  existingCostLedgerEntries?: CostLedgerEntry[];
  initialHeatNo?: string | null;
}

const normalizeAlloyKey = (s: string) =>
  (s || '').replace(/[\s\-_()]/g, '').toUpperCase();

const inputCls =
  'w-full h-10 px-3 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500';
const labelCls = 'text-[10.5px] font-bold uppercase tracking-wider text-slate-600';

const CostEntryDialog = ({ open, onClose, onSave, editEntry, productionManager, existingCostLedgerEntries = [], initialHeatNo }: Props) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { profile, canViewModule, canEditModule } = useAuth();
  const canViewProfit = !productionManager && canViewModule('costLedgerProfit');
  const canEditProfit = !productionManager && canEditModule('costLedgerProfit');
  const { getByModule, loading: materialsLoading } = useMaterials();
  const activeMaterials = useMemo(() => getByModule('costLedger'), [getByModule]);

  const [form, setForm] = useState<CostLedgerFormData>(() => buildEmptyCostForm(activeMaterials));
  const [heats, setHeats] = useState<ProductionLedgerEntry[]>([]);
  const [alloys, setAlloys] = useState<AlloyMaster[]>([]);
  const [heatsLoading, setHeatsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Subscribe to alloys on open
  useEffect(() => {
    if (open) {
      const unsub = subscribeActiveAlloys((fetched) => {
        setAlloys(fetched);
        if (!editEntry && initialHeatNo) {
          setForm((prev) => {
            if (!prev.alloyType) return prev;
            const alloyKey = normalizeAlloyKey(prev.alloyType);
            const matched = fetched.find(
              (a) =>
                a.alloyCode.trim().toUpperCase() === prev.alloyType.trim().toUpperCase() ||
                normalizeAlloyKey(a.alloyCode) === alloyKey ||
                normalizeAlloyKey(a.alloyName) === alloyKey,
            );
            if (!matched) return prev;
            return { ...prev, marginPercentage: matched.defaultSellingMarginPercentage };
          });
        }
      });
      return () => unsub();
    }
  }, [open, editEntry, initialHeatNo]);

  // Fetch production heats on open (and pre-populate if initialHeatNo is provided)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const loadHeats = async () => {
      setHeatsLoading(true);
      try {
        const fetched = await fetchProductionHeats();
        if (cancelled) return;

        const existingHeatNos = new Set(existingCostLedgerEntries.map((e) => e.heatNo));
        let availableHeats: ProductionLedgerEntry[];

        if (productionManager) {
          // Only allow heats that have approved QC and are not already in Cost Ledger
          const qcs = await fetchQualityControlEntries();
          if (cancelled) return;
          const approvedHeatNos = new Set(qcs.filter((q) => q.verified).map((q) => q.heatNo));
          availableHeats = fetched.filter(
            (h) => approvedHeatNos.has(h.heatNo) && !existingHeatNos.has(h.heatNo),
          );
        } else {
          // Admin side: only filter out heats that are already in Cost Ledger
          availableHeats = fetched.filter((h) => !existingHeatNos.has(h.heatNo));
        }

        const normTargetHeat = (initialHeatNo || '').trim().toLowerCase();
        if (normTargetHeat && !editEntry) {
          const matchedHeat =
            fetched.find((h) => h.heatNo === initialHeatNo) ||
            fetched.find((h) => (h.heatNo || '').trim().toLowerCase() === normTargetHeat);

          if (matchedHeat) {
            if (!availableHeats.some((h) => h.id === matchedHeat.id)) {
              availableHeats = [matchedHeat, ...availableHeats];
            }
            setHeats(availableHeats);

            const dateStr =
              matchedHeat.date instanceof Timestamp
                ? matchedHeat.date.toDate().toISOString().split('T')[0]
                : new Date().toISOString().split('T')[0];

            const alloyKey = normalizeAlloyKey(matchedHeat.alloyType);
            const matchingAlloy = alloys.find(
              (a) =>
                a.alloyCode.trim().toUpperCase() === matchedHeat.alloyType.trim().toUpperCase() ||
                normalizeAlloyKey(a.alloyCode) === alloyKey ||
                normalizeAlloyKey(a.alloyName) === alloyKey,
            );
            const defaultMargin = matchingAlloy
              ? matchingAlloy.defaultSellingMarginPercentage
              : 6;

            setForm((prev) => ({
              ...prev,
              heatNo: matchedHeat.heatNo,
              date: dateStr,
              alloyType: matchedHeat.alloyType,
              goodIngotsKg: matchedHeat.goodIngots || 0,
              marginPercentage: defaultMargin,
              materials: prev.materials.map((m) => {
                const prodMat = matchedHeat.materials?.find(
                  (pm) => pm.materialId === m.materialId || pm.materialCode === m.materialCode,
                );
                const weight = prodMat ? prodMat.weightKg : 0;
                const rate = m.ratePerKg || 0;
                return {
                  ...m,
                  weightKg: weight,
                  ratePerKg: rate,
                  amount: weight * rate,
                };
              }),
            }));
            return;
          }
        }

        setHeats(availableHeats);
      } catch (err) {
        console.error('Failed to load heats', err);
      } finally {
        if (!cancelled) setHeatsLoading(false);
      }
    };
    loadHeats();

    return () => {
      cancelled = true;
    };
  }, [open, productionManager, existingCostLedgerEntries, initialHeatNo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load edit entry or reset form
  useEffect(() => {
    if (!open) return;

    if (editEntry) {
      const dateStr = editEntry.date instanceof Timestamp
        ? editEntry.date.toDate().toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

      // Merge saved materials with active materials (ensures any new materials also show up)
      const mergedMaterials = activeMaterials.map((m) => {
        const saved = editEntry.materials?.find(
          (sm) => sm.materialId === m.id || sm.materialId === m.materialId || sm.materialCode === m.materialCode
        );
        const savedRate = saved ? (saved.ratePerKg ?? (saved as any).costPerKg ?? (saved as any).rate ?? 0) : 0;
        const savedAmt = saved ? (saved.amount ?? (saved as any).totalCost ?? 0) : 0;
        return {
          materialId: m.id,
          materialCode: m.materialCode,
          materialName: m.materialName,
          weightKg: saved ? (saved.weightKg ?? 0) : 0,
          ratePerKg: savedRate,
          amount: savedAmt || (saved ? saved.weightKg * savedRate : 0),
        };
      });

      setForm({
        productionId: editEntry.productionId || '',
        heatNo: editEntry.heatNo,
        date: dateStr,
        alloyType: editEntry.alloyType,
        employeeName: editEntry.employeeName || profile?.name || '',
        role: editEntry.role || profile?.role || '',
        notified: editEntry.notified || false,
        goodIngotsKg: editEntry.goodIngotsKg || 0,
        laborCostPerKg: editEntry.laborCostPerKg ?? 0,
        marginPercentage: editEntry.marginPercentage ?? editEntry.sellingMarginPercentage ?? 6,
        soldPricePerKg: editEntry.soldPricePerKg ?? null,
        materials: mergedMaterials,
      });
    } else {
      setForm({
        ...buildEmptyCostForm(activeMaterials),
        soldPricePerKg: null,
        employeeName: profile?.name || '',
        role: profile?.role || '',
      });
    }
    setError('');
  }, [editEntry, open, activeMaterials, profile]); // eslint-disable-line react-hooks/exhaustive-deps

  // Form value setters
  const set = (key: keyof Omit<CostLedgerFormData, 'materials'>, val: any) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const setNum = (key: keyof Omit<CostLedgerFormData, 'materials'>, val: string) =>
    setForm((prev) => ({ ...prev, [key]: val === '' ? 0 : parseFloat(val) || 0 }));

  const setMaterialRate = (materialId: string, val: string) => {
    const rate = val === '' ? 0 : parseFloat(val) || 0;
    setForm((prev) => ({
      ...prev,
      materials: prev.materials.map((m) =>
        m.materialId === materialId
          ? { ...m, ratePerKg: rate, amount: m.weightKg * rate }
          : m
      ),
    }));
  };

  // Handle Heat Selection
  const handleHeatChange = (heatNo: string) => {
    const selected = heats.find(h => h.heatNo === heatNo);
    if (!selected) return;

    const dateStr = selected.date instanceof Timestamp
      ? selected.date.toDate().toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

    // Find default selling margin from Alloy Master for this alloy code
    const alloyKey = normalizeAlloyKey(selected.alloyType);
    const matchingAlloy = alloys.find(
      (a) =>
        a.alloyCode.trim().toUpperCase() === selected.alloyType.trim().toUpperCase() ||
        normalizeAlloyKey(a.alloyCode) === alloyKey ||
        normalizeAlloyKey(a.alloyName) === alloyKey,
    );
    const defaultMargin = matchingAlloy ? matchingAlloy.defaultSellingMarginPercentage : 6;

    setForm((prev) => {
      // Map selected production materials to our cost ledger form's materials
      const updatedMaterials = prev.materials.map((m) => {
        const prodMat = selected.materials?.find(
          (pm) => pm.materialId === m.materialId || pm.materialCode === m.materialCode
        );
        const weight = prodMat ? prodMat.weightKg : 0;
        const rate = m.ratePerKg || 0;
        return {
          ...m,
          weightKg: weight,
          ratePerKg: rate,
          amount: weight * rate,
        };
      });

      return {
        ...prev,
        productionId: selected.productionId || '',
        heatNo: selected.heatNo,
        date: dateStr,
        alloyType: selected.alloyType,
        goodIngotsKg: selected.goodIngots || 0,
        marginPercentage: defaultMargin,
        materials: updatedMaterials,
      };
    });
  };

  const liveTotals = calculateTotals(form);

  const handleSave = async () => {
    if (!form.heatNo.trim()) { setError('Heat No is required.'); return; }
    if (!form.employeeName.trim()) { setError('Employee Name is required.'); return; }
    if (!form.role.trim()) { setError('Employee Role is required.'); return; }

    setSaving(true);
    try {
      // Map materials to use master materialId (e.g. "MAT003") for Firestore schema compliance
      const mappedMaterials = form.materials.map((m) => {
        const match = activeMaterials.find(
          (am) => am.id === m.materialId || am.materialCode === m.materialCode
        );
        return {
          materialId: match ? match.materialId : m.materialId,
          materialCode: m.materialCode,
          materialName: m.materialName,
          weightKg: m.weightKg,
          ratePerKg: m.ratePerKg,
          amount: m.amount,
        };
      });

      await onSave({
        ...form,
        soldPricePerKg: canEditProfit ? form.soldPricePerKg : undefined,
        materials: mappedMaterials,
      });
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Failed to save Cost Entry.');
    } finally {
      setSaving(false);
    }
  };

  const isFormLoading = materialsLoading;
  const usedMaterials = useMemo(
    () => form.materials.filter((m) => Number(m.weightKg) > 0),
    [form.materials]
  );

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="lg"
      fullWidth
      fullScreen={isMobile}
      disableRestoreFocus
      slotProps={{
        paper: {
          sx: {
            borderRadius: isMobile ? 0 : '18px',
            bgcolor: '#F8FAFC',
            maxHeight: isMobile ? '100vh' : '94vh',
            overflow: 'hidden',
          },
        },
      }}
    >
      {/* Clean White Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">
            {editEntry ? `Edit Cost Entry — ${editEntry.heatNo}` : 'Add Cost Ledger Entry'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enter material rates and production sales details.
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
            borderRadius: '10px',
            '&:hover': { bgcolor: '#F8FAFC', color: '#0F172A' },
          }}
        >
          <X size={16} />
        </IconButton>
      </div>

      <DialogContent sx={{ p: 3, overflowY: 'auto' }}>
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        {isFormLoading ? (
          <div className="py-12 text-center">
            <CircularProgress size={28} />
            <p className="mt-3 text-xs text-slate-500 font-medium">
              Loading materials master data...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: General Information + Sales & Revenue Setup */}
            <div className="lg:col-span-5 space-y-5">
              {/* Card 1: General Information */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-800 pb-2.5 border-b border-slate-100">
                  General Information
                </h3>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>
                    Select Heat from Production <span className="text-rose-500">*</span>
                  </span>
                  {heatsLoading ? (
                    <div className="flex items-center gap-2 py-2 text-slate-500 text-xs">
                      <RefreshCw size={14} className="animate-spin" /> Loading production heats...
                    </div>
                  ) : (
                    <select
                      value={form.heatNo}
                      onChange={(e) => handleHeatChange(e.target.value)}
                      disabled={!!editEntry || !!initialHeatNo}
                      className={inputCls}
                    >
                      <option value="">-- Select a Heat Number --</option>
                      {heats.map((h) => (
                        <option key={h.id} value={h.heatNo}>
                          {h.productionId ? `${h.productionId} • ` : ''}
                          {h.heatNo} ({h.alloyType} —{' '}
                          {new Date(
                            h.date instanceof Timestamp ? h.date.seconds * 1000 : h.date
                          ).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          )
                        </option>
                      ))}
                    </select>
                  )}
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>Process ID</span>
                    <input
                      type="text"
                      disabled
                      value={(form as { productionId?: string }).productionId || '—'}
                      className={`${inputCls} font-mono font-bold text-[#0F3D5E]`}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>Heat No</span>
                    <input
                      type="text"
                      disabled
                      value={form.heatNo || '—'}
                      className={`${inputCls} font-mono font-semibold`}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>Alloy Type</span>
                    <input
                      type="text"
                      disabled
                      value={form.alloyType || '—'}
                      className={inputCls}
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Date</span>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => set('date', e.target.value)}
                    className={inputCls}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>
                      Employee Name <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="text"
                      value={form.employeeName}
                      onChange={(e) => set('employeeName', e.target.value)}
                      placeholder="e.g. John Doe"
                      className={inputCls}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>
                      Employee Role <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="text"
                      value={form.role}
                      onChange={(e) => set('role', e.target.value)}
                      placeholder="e.g. Supervisor"
                      className={inputCls}
                    />
                  </label>
                </div>
              </section>

              {/* Card 2: Sales & Revenue Setup */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-800 pb-2.5 border-b border-slate-100">
                  Sales &amp; Revenue Setup
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>Good Ingots Produced (Kg)</span>
                    <div className="relative">
                      <input
                        type="number"
                        disabled
                        value={form.goodIngotsKg || ''}
                        placeholder="0"
                        className={`${inputCls} pr-9 text-right font-mono font-semibold`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                        Kg
                      </span>
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>
                      Labor Cost / Kg <span className="text-rose-500">*</span>
                    </span>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.laborCostPerKg || ''}
                        onChange={(e) => setNum('laborCostPerKg', e.target.value)}
                        placeholder="0.00"
                        className={`${inputCls} pl-6 pr-10 text-right font-mono`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                        /Kg
                      </span>
                    </div>
                  </label>
                </div>

                {!productionManager && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>
                        Selling Margin (%) <span className="text-rose-500">*</span>
                      </span>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={form.marginPercentage || ''}
                          onChange={(e) => setNum('marginPercentage', e.target.value)}
                          placeholder="0"
                          className={`${inputCls} pr-8 text-right font-mono`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                          %
                        </span>
                      </div>
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className={labelCls}>Selling Price / Kg (Auto)</span>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                          ₹
                        </span>
                        <input
                          type="text"
                          disabled
                          value={
                            liveTotals.sellingPricePerKg
                              ? liveTotals.sellingPricePerKg.toFixed(2)
                              : '0.00'
                          }
                          className={`${inputCls} pl-6 pr-10 text-right font-mono font-semibold`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                          /Kg
                        </span>
                      </div>
                    </label>
                  </div>
                )}

                {canViewProfit && (
                  <label className="flex flex-col gap-1.5">
                    <span className={labelCls}>Sold Cost / Kg (Optional)</span>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={!canEditProfit}
                        value={
                          form.soldPricePerKg !== undefined && form.soldPricePerKg !== null
                            ? form.soldPricePerKg
                            : ''
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            soldPricePerKg: raw.trim() === '' ? null : parseFloat(raw) || 0,
                          }));
                        }}
                        placeholder="Leave blank if not sold"
                        className={`${inputCls} pl-6 pr-10 text-right font-mono`}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                        /Kg
                      </span>
                    </div>
                  </label>
                )}
              </section>
            </div>

            {/* Right Column: Materials Rates Ledger + Live Cost Sheet Summary */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[13px] font-bold uppercase tracking-wider text-slate-800">
                      Materials Rates Ledger
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Showing only raw materials consumed in this production heat
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    {usedMaterials.length} material{usedMaterials.length === 1 ? '' : 's'}
                  </span>
                </div>

                {usedMaterials.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    {form.heatNo
                      ? 'No raw material quantities recorded for this heat.'
                      : 'Select a heat from Production to enter rates for consumed raw materials.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                    <table className="min-w-full border-collapse">
                      <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-2.5 text-left text-[10.5px] font-bold text-slate-500 uppercase tracking-wider w-10 border-r border-slate-200">
                            #
                          </th>
                          <th className="px-4 py-2.5 text-left text-[10.5px] font-bold text-slate-500 uppercase tracking-wider border-r border-slate-200">
                            Material
                          </th>
                          <th className="px-4 py-2.5 text-right text-[10.5px] font-bold text-slate-500 uppercase tracking-wider w-28 border-r border-slate-200">
                            Qty (Kg)
                          </th>
                          <th className="px-4 py-2.5 text-right text-[10.5px] font-bold text-slate-500 uppercase tracking-wider w-36 border-r border-slate-200">
                            Rate (₹/Kg)
                          </th>
                          <th className="px-4 py-2.5 text-right text-[10.5px] font-bold text-slate-500 uppercase tracking-wider w-36">
                            Amount (₹)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {usedMaterials.map((m, index) => {
                          const qty = m.weightKg;
                          const rate = m.ratePerKg;
                          const amount = m.amount;

                          return (
                            <tr key={m.materialId} className="hover:bg-slate-50 transition-colors">
                              <td className="px-4 py-2.5 text-slate-400 font-mono text-xs border-r border-slate-200">
                                {index + 1}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-800 border-r border-slate-200">
                                <span className="font-bold">{m.materialCode}</span>
                                <span className="text-[11px] text-slate-400 block">
                                  {m.materialName}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-right font-mono font-semibold text-slate-800 border-r border-slate-200">
                                {qty.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-right border-r border-slate-200">
                                <div className="relative inline-block w-28">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-semibold pointer-events-none">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    value={rate === 0 ? '' : rate}
                                    onChange={(e) => setMaterialRate(m.materialId, e.target.value)}
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    className="w-full h-8 pl-6 pr-2 text-right text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 font-mono"
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-right font-mono font-bold text-slate-900">
                                {amount > 0
                                  ? `₹${amount.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-50 border-t border-slate-200">
                        <tr>
                          <td
                            colSpan={2}
                            className="px-4 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600 border-r border-slate-200"
                          >
                            Total
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-slate-900 border-r border-slate-200">
                            {liveTotals.totalInputKg.toLocaleString()} Kg
                          </td>
                          <td className="px-4 py-2.5 border-r border-slate-200" />
                          <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-slate-900">
                            ₹{liveTotals.totalMaterialCost.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </section>

              {/* Live Cost Sheet Summary */}
              <section className="rounded-2xl bg-[#0B0F17] text-white p-5 space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Live Cost Sheet Summary
                  </span>
                  {!productionManager && (
                    <span className="text-xs font-bold text-emerald-400">
                      Selling Price: ₹{liveTotals.sellingPricePerKg.toFixed(2)}/Kg ({form.marginPercentage}%)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">Total Input</span>
                    <span className="font-bold text-sm text-white">
                      {liveTotals.totalInputKg.toLocaleString()} Kg
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Yield Efficiency</span>
                    <span className="font-bold text-sm text-white">
                      {liveTotals.efficiencyPercentage}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Total Material Cost</span>
                    <span className="font-bold text-sm text-amber-400">
                      ₹{liveTotals.totalMaterialCost.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Material Cost / Kg</span>
                    <span className="font-bold text-sm text-slate-200">
                      ₹{liveTotals.materialCostPerKg.toLocaleString()}/Kg
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Total Prod Cost</span>
                    <span className="font-bold text-sm text-white">
                      ₹{liveTotals.totalProductionCost.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Prod Cost / Kg</span>
                    <span className="font-bold text-sm text-emerald-400">
                      ₹{liveTotals.totalProductionCostPerKg.toLocaleString()}/Kg
                    </span>
                  </div>
                  {canViewProfit && (() => {
                    const hasSold =
                      form.soldPricePerKg !== undefined && form.soldPricePerKg !== null;
                    const totalSellCost = hasSold
                      ? Number(form.goodIngotsKg || 0) * Number(form.soldPricePerKg)
                      : null;
                    const profitAmt =
                      totalSellCost !== null
                        ? totalSellCost - liveTotals.totalProductionCost
                        : null;
                    return (
                      <>
                        <div>
                          <span className="text-slate-400 block">Total Selling Cost</span>
                          <span className="font-bold text-sm text-purple-300">
                            {totalSellCost !== null
                              ? `₹${totalSellCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Profit Amount</span>
                          <span
                            className={`font-bold text-sm ${
                              profitAmt === null
                                ? 'text-slate-400'
                                : profitAmt >= 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {profitAmt !== null
                              ? `₹${profitAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : '—'}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>
            </div>
          </div>
        )}
      </DialogContent>

      {/* Sticky White Footer */}
      <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5 flex-shrink-0">
        <Button variant="outlined" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={saving || !form.heatNo || isFormLoading}
          sx={{ backgroundColor: '#0B0F17', '&:hover': { backgroundColor: '#1E293B' } }}
        >
          {saving ? (
            <div className="flex items-center gap-1.5">
              <CircularProgress size={16} color="inherit" />
              <span>Saving...</span>
            </div>
          ) : editEntry ? (
            'Update Entry'
          ) : (
            'Add Cost Entry'
          )}
        </Button>
      </div>
    </Dialog>
  );
};

export default CostEntryDialog;
