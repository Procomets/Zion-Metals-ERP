import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { X, FlaskConical, Info, CheckCircle2, Clock } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';
import type { QualityControlEntry, QCElement } from '../types/qualityControl.types';
import { submitQualityControlEntry } from '../services/qualityControl.service';
import { subscribeActiveAlloys } from '../../alloyMaster/services/alloyMaster.service';
import type { AlloyMaster } from '../../alloyMaster/types/alloyMaster.types';
import { useAuth } from '../../../context/AuthContext';

interface QCEntryModalProps {
  open: boolean;
  onClose: () => void;
  production: ProductionLedgerEntry | null;
  existingQc?: QualityControlEntry | null;
  onSubmitted: (message: string) => void;
}

interface ElementDraft extends QCElement {
  rawInput: string;
}

const normalizeAlloy = (val: string) => (val || '').replace(/[\s\-_()]/g, '').toUpperCase();

const formatDateDisplay = (ts: any) => {
  if (!ts) return '—';
  const d = ts instanceof Timestamp ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const QCEntryModal = ({
  open,
  onClose,
  production,
  existingQc,
  onSubmitted,
}: QCEntryModalProps) => {
  const { profile } = useAuth();
  const [alloys, setAlloys] = useState<AlloyMaster[]>([]);
  const [elements, setElements] = useState<ElementDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const unsub = subscribeActiveAlloys(setAlloys);
    return () => unsub();
  }, [open]);

  useEffect(() => {
    if (!open || !production) return;
    setError('');

    // If re-checking an existing QC record that already has elements, start with those
    if (existingQc?.elements && existingQc.elements.length > 0) {
      setElements(
        existingQc.elements.map((el) => ({
          ...el,
          rawInput: String(el.observedValue ?? ''),
        }))
      );
      return;
    }

    // Otherwise load chemical composition ranges from Alloy Master
    const targetKey = normalizeAlloy(production.alloyType);
    const matchedAlloy = alloys.find(
      (a) =>
        normalizeAlloy(a.alloyCode) === targetKey ||
        normalizeAlloy(a.alloyName) === targetKey
    );

    if (matchedAlloy?.chemicalComposition?.length) {
      setElements(
        matchedAlloy.chemicalComposition.map((c) => ({
          element: c.element,
          minValue: Number(c.min) || 0,
          maxValue: Number(c.max) || 0,
          observedValue: 0,
          unit: c.unit || '%',
          status: 'FAIL',
          rawInput: '',
        }))
      );
    } else {
      setElements([]);
    }
  }, [open, production, existingQc, alloys]);

  const handleObservedChange = (index: number, raw: string) => {
    setElements((prev) =>
      prev.map((el, idx) => {
        if (idx !== index) return el;
        const parsed = parseFloat(raw);
        const val = Number.isFinite(parsed) ? parsed : 0;
        const pass = raw.trim() !== '' && val >= el.minValue && val <= el.maxValue;
        return {
          ...el,
          rawInput: raw,
          observedValue: val,
          status: pass ? 'PASS' : 'FAIL',
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!production) return;
    setError('');

    if (elements.length === 0) {
      setError(`No chemical composition configured in Alloy Master for ${production.alloyType}.`);
      return;
    }

    for (const el of elements) {
      if (el.rawInput.trim() === '') {
        setError(`Please enter observed value for ${el.element}.`);
        return;
      }
    }

    const cleanElements: QCElement[] = elements.map(({ rawInput: _raw, ...rest }) => rest);
    const overallStatus: 'PASS' | 'FAIL' = cleanElements.every((el) => el.status === 'PASS')
      ? 'PASS'
      : 'FAIL';

    setSaving(true);
    try {
      await submitQualityControlEntry({
        existingQcId: existingQc?.id,
        productionId: production.productionId || undefined,
        heatNo: production.heatNo,
        productionLedgerId: production.id,
        alloyType: production.alloyType,
        date: production.date || Timestamp.now(),
        furnaceNo: production.furnaceNo,
        operatorName: production.operatorName,
        supervisorName: production.supervisorName || profile?.name || 'Supervisor',
        shiftStartTime: production.shiftStartTime || '09:00',
        shiftStartPeriod: production.shiftStartPeriod || 'AM',
        shiftEndTime: production.shiftEndTime || '06:00',
        shiftEndPeriod: production.shiftEndPeriod || 'PM',
        elements: cleanElements,
        overallStatus,
      });
      onSubmitted(
        overallStatus === 'PASS'
          ? `QC submitted for ${production.heatNo} (PASS) — moved to Quality Approval.`
          : `QC submitted for ${production.heatNo} (FAIL) — failed specification limits.`
      );
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message ?? 'Failed to submit Quality Control entry.');
    } finally {
      setSaving(false);
    }
  };

  if (!production) return null;

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="sm"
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
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-[17px] font-bold text-[#0F3D5E]">Quality Control Entry</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono">
            {production.productionId ? `${production.productionId} • ` : ''}
            Heat #{production.heatNo}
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

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <DialogContent sx={{ p: 3, overflowY: 'auto' }}>
          <div className="space-y-4">
            {/* Pending Banner */}
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-amber-800">
              <Clock size={15} className="shrink-0" />
              <span>
                {existingQc?.overallStatus === 'FAIL'
                  ? 'Previous QC failed specification limits. Enter updated lab values.'
                  : 'Quality Control entry is pending.'}
              </span>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-semibold">
                {error}
              </div>
            )}

            {/* Heat Information */}
            <section className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Info size={14} className="text-slate-500" />
                <span>Heat Information</span>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                {[
                  ['Process ID', production.productionId || '—'],
                  ['Heat Number', production.heatNo],
                  ['Date', formatDateDisplay(production.date)],
                  ['Alloy Type', production.alloyType],
                  ['Furnace', production.furnaceNo],
                  [
                    'Shift Start',
                    `${production.shiftStartTime || '—'} ${production.shiftStartPeriod || ''}`.trim(),
                  ],
                  [
                    'Shift End',
                    `${production.shiftEndTime || '—'} ${production.shiftEndPeriod || ''}`.trim(),
                  ],
                  ['Operator', production.operatorName || '—'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-0.5">
                    <span className="text-slate-400 font-medium">{k}</span>
                    <span className="font-semibold text-slate-900">{v}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Chemical Composition */}
            <section className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <FlaskConical size={14} className="text-slate-500" />
                <span>Chemical Composition</span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                {elements.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No chemical composition limits found in Alloy Master for{' '}
                    <strong>{production.alloyType}</strong>.
                  </div>
                ) : (
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="px-4 py-2.5 text-left">Element</th>
                        <th className="px-3 py-2.5 text-center">Min</th>
                        <th className="px-3 py-2.5 text-center">Max</th>
                        <th className="px-3 py-2.5 text-center">Observed</th>
                        <th className="px-4 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {elements.map((el, index) => {
                        const hasVal = el.rawInput.trim() !== '';
                        return (
                          <tr key={el.element} className="hover:bg-slate-50/50">
                            <td className="px-4 py-2.5 font-bold text-slate-900">{el.element}</td>
                            <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                              {el.minValue}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                              {el.maxValue}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <input
                                type="number"
                                step="any"
                                required
                                placeholder="0.00"
                                value={el.rawInput}
                                onChange={(e) => handleObservedChange(index, e.target.value)}
                                className="w-24 h-9 px-2.5 text-center font-mono text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                              />
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              {!hasVal ? (
                                <span className="text-slate-400 font-semibold">—</span>
                              ) : el.status === 'PASS' ? (
                                <span className="inline-flex px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  PASS
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  FAIL
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>
        </DialogContent>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-end gap-2.5 flex-shrink-0">
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={saving}
            sx={{ borderColor: '#FCA5A5', color: '#DC2626', '&:hover': { borderColor: '#DC2626', bgcolor: '#FEF2F2' } }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || elements.length === 0}
            startIcon={!saving ? <CheckCircle2 size={15} /> : undefined}
            sx={{ bgcolor: '#0B0F17', '&:hover': { bgcolor: '#1E293B' } }}
          >
            {saving ? <CircularProgress size={16} color="inherit" /> : 'Submit QC'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
