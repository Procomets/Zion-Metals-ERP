import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Box,
  Grid,
  Alert,
  Chip,
  CircularProgress,
} from '@mui/material';
import { ShieldPlus, Save, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type { QCElement, QCNotification } from '../types/qualityControl.types';
import { createQualityControlFromNotification } from '../services/qualityControl.service';
import type { AlloyMaster, ChemicalElement } from '../../alloyMaster/types/alloyMaster.types';

interface EnterQCDialogProps {
  open: boolean;
  onClose: () => void;
  notification: QCNotification | null;
  onSaved: (heatNo: string) => void;
}

interface ElementDraft {
  element: string;
  minValue: number;
  maxValue: number;
  observedStr: string;
  unit: string;
}

interface HeatDetails {
  productionLedgerId: string;
  heatNo: string;
  alloyType: string;
  dateTs: Timestamp;
  dateDisplay: string;
  operatorName: string;
  furnaceNo: string;
  supervisorName: string;
  shiftStartTime: string;
  shiftStartPeriod: 'AM' | 'PM';
  shiftEndTime: string;
  shiftEndPeriod: 'AM' | 'PM';
  shiftDisplay: string;
}

const normalizeCode = (s: string) =>
  (s || '').replace(/[\s\-_()]/g, '').toUpperCase();

const toTimestamp = (
  ts: Timestamp | { toDate?: () => Date } | Date | string | number | null | undefined,
): Timestamp => {
  if (ts instanceof Timestamp) return ts;
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function') {
    return Timestamp.fromDate(ts.toDate());
  }
  if (ts && (typeof ts === 'string' || typeof ts === 'number' || ts instanceof Date)) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) return Timestamp.fromDate(d);
  }
  return Timestamp.now();
};

const formatDisplayDate = (ts: Timestamp): string => {
  try {
    return ts.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
};

const evaluateStatus = (
  observedStr: string,
  minValue: number,
  maxValue: number,
): 'PASS' | 'FAIL' | 'PENDING' => {
  if (observedStr.trim() === '') return 'PENDING';
  const num = Number(observedStr);
  if (Number.isNaN(num)) return 'PENDING';
  return num >= minValue && num <= maxValue ? 'PASS' : 'FAIL';
};

const mapCompositionToDrafts = (comp: ChemicalElement[]): ElementDraft[] =>
  comp.map((c) => ({
    element: c.element,
    minValue: Number(c.min) || 0,
    maxValue: Number(c.max) || 0,
    observedStr: '',
    unit: c.unit || '%',
  }));

const strField = (data: Record<string, unknown> | null, key: string): string =>
  data && typeof data[key] === 'string' ? (data[key] as string).trim() : '';

const EnterQCDialog = ({ open, onClose, notification, onSaved }: EnterQCDialogProps) => {
  const [loadingContext, setLoadingContext] = useState(false);
  const [heatDetails, setHeatDetails] = useState<HeatDetails | null>(null);
  const [matchedAlloyLabel, setMatchedAlloyLabel] = useState('');
  const [alloyMissingError, setAlloyMissingError] = useState('');
  const [elements, setElements] = useState<ElementDraft[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Fetch productionLedger (by heatNo / productionLedgerId) and alloyMaster (by alloyType)
  useEffect(() => {
    if (!open || !notification) return;

    let cancelled = false;
    const initDialog = async () => {
      setLoadingContext(true);
      setError('');
      setAlloyMissingError('');
      setMatchedAlloyLabel('');
      setElements([]);

      const targetHeatNo = (notification.heatNo || '').trim();
      let prodId = notification.productionLedgerId || '';
      let prodData: Record<string, unknown> | null = null;

      try {
        // 1. Fetch productionLedger using heatNo first
        if (targetHeatNo) {
          const prodQ = query(
            collection(db, 'productionLedger'),
            where('heatNo', '==', targetHeatNo),
            limit(1),
          );
          const prodQSnap = await getDocs(prodQ);
          if (!prodQSnap.empty) {
            prodId = prodQSnap.docs[0].id;
            prodData = prodQSnap.docs[0].data() as Record<string, unknown>;
          }
        }

        // 2. Fallback to productionLedgerId if heatNo query had no exact match
        if (!prodData && notification.productionLedgerId) {
          const prodSnap = await getDoc(
            doc(db, 'productionLedger', notification.productionLedgerId),
          );
          if (prodSnap.exists()) {
            prodId = prodSnap.id;
            prodData = prodSnap.data() as Record<string, unknown>;
          }
        }

        // 3. Final fallback: case-insensitive / trimmed heatNo match
        if (!prodData && targetHeatNo) {
          const allProdSnap = await getDocs(collection(db, 'productionLedger'));
          const normTarget = targetHeatNo.toLowerCase();
          const matchedDoc = allProdSnap.docs.find((d) => {
            const h = d.data().heatNo;
            return typeof h === 'string' && h.trim().toLowerCase() === normTarget;
          });
          if (matchedDoc) {
            prodId = matchedDoc.id;
            prodData = matchedDoc.data() as Record<string, unknown>;
          }
        }

        // 4. Fetch alloy ranges from alloyMaster using alloyType
        const alloySnap = await getDocs(collection(db, 'alloyMaster'));
        const allAlloys = alloySnap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as AlloyMaster),
        );

        if (cancelled) return;

        const resolvedAlloyType =
          strField(prodData, 'alloyType') || (notification.alloyType || '').trim();
        const dateTs = toTimestamp(
          (prodData?.date as Timestamp | undefined) || notification.createdAt,
        );
        const shiftStartTime = strField(prodData, 'shiftStartTime');
        const shiftStartPeriod: 'AM' | 'PM' =
          strField(prodData, 'shiftStartPeriod') === 'PM' ? 'PM' : 'AM';
        const shiftEndTime = strField(prodData, 'shiftEndTime');
        const shiftEndPeriod: 'AM' | 'PM' =
          strField(prodData, 'shiftEndPeriod') === 'AM' ? 'AM' : 'PM';

        const shiftDisplay =
          shiftStartTime || shiftEndTime
            ? `${shiftStartTime || '—'} ${shiftStartPeriod} – ${shiftEndTime || '—'} ${shiftEndPeriod}`
            : '—';

        setHeatDetails({
          productionLedgerId: prodId,
          heatNo: targetHeatNo,
          alloyType: resolvedAlloyType,
          dateTs,
          dateDisplay: formatDisplayDate(dateTs),
          operatorName: strField(prodData, 'operatorName'),
          furnaceNo: strField(prodData, 'furnaceNo'),
          supervisorName: strField(prodData, 'supervisorName'),
          shiftStartTime,
          shiftStartPeriod,
          shiftEndTime,
          shiftEndPeriod,
          shiftDisplay,
        });

        // Match alloy from alloyMaster (prefer exact trimmed case-insensitive, then normalized, and prefer Active)
        const targetExact = resolvedAlloyType.trim().toUpperCase();
        const targetNorm = normalizeCode(resolvedAlloyType);
        const sortedAlloys = [...allAlloys].sort((a, b) =>
          a.status === 'Active' && b.status !== 'Active' ? -1 : 1,
        );

        const matchedAlloy =
          sortedAlloys.find(
            (a) =>
              a.alloyCode?.trim().toUpperCase() === targetExact ||
              a.alloyName?.trim().toUpperCase() === targetExact,
          ) ||
          sortedAlloys.find(
            (a) =>
              normalizeCode(a.alloyCode) === targetNorm ||
              normalizeCode(a.alloyName) === targetNorm,
          );

        if (matchedAlloy && matchedAlloy.chemicalComposition?.length) {
          setMatchedAlloyLabel(`${matchedAlloy.alloyName} (${matchedAlloy.alloyCode})`);
          setElements(mapCompositionToDrafts(matchedAlloy.chemicalComposition));
        } else {
          setAlloyMissingError(
            `Alloy "${resolvedAlloyType || 'Unknown'}" was not found in Alloy Master. Please add its chemical composition ranges in Alloy Master first.`,
          );
        }
      } catch (err) {
        console.error('Failed to fetch heat / alloy details for QC entry:', err);
        if (!cancelled) {
          setError('Failed to load heat and alloy specifications.');
        }
      } finally {
        if (!cancelled) setLoadingContext(false);
      }
    };

    initDialog();
    return () => {
      cancelled = true;
    };
  }, [open, notification]);

  const handleObservedChange = (index: number, val: string) => {
    setElements((prev) =>
      prev.map((el, i) => (i === index ? { ...el, observedStr: val } : el)),
    );
  };

  const summary = useMemo(() => {
    let filled = 0;
    let passed = 0;
    let failed = 0;
    elements.forEach((el) => {
      const st = evaluateStatus(el.observedStr, el.minValue, el.maxValue);
      if (st !== 'PENDING') filled++;
      if (st === 'PASS') passed++;
      if (st === 'FAIL') failed++;
    });
    const allFilled = elements.length > 0 && filled === elements.length;
    const overallStatus: 'PASS' | 'FAIL' =
      allFilled && failed === 0 ? 'PASS' : 'FAIL';
    return { filled, passed, failed, allFilled, overallStatus };
  }, [elements]);

  const handleSubmit = async () => {
    if (!notification || !heatDetails) return;
    if (elements.length === 0) {
      setError('Cannot submit without Alloy Master element ranges.');
      return;
    }

    const missingElements = elements.filter(
      (e) => e.observedStr.trim() === '' || Number.isNaN(Number(e.observedStr)),
    );
    if (missingElements.length > 0) {
      setError(
        `Please enter observed values for all elements (${missingElements.map((m) => m.element).join(', ')}).`,
      );
      return;
    }

    setSaving(true);
    setError('');
    try {
      const qcElements: QCElement[] = elements.map((e) => {
        const observedValue = parseFloat(e.observedStr);
        const status: 'PASS' | 'FAIL' =
          observedValue >= e.minValue && observedValue <= e.maxValue ? 'PASS' : 'FAIL';
        return {
          element: e.element,
          minValue: e.minValue,
          maxValue: e.maxValue,
          observedValue,
          unit: e.unit,
          status,
        };
      });

      const overallStatus: 'PASS' | 'FAIL' = qcElements.every((e) => e.status === 'PASS')
        ? 'PASS'
        : 'FAIL';

      await createQualityControlFromNotification({
        notificationId: notification.id,
        heatNo: heatDetails.heatNo,
        productionLedgerId: heatDetails.productionLedgerId,
        alloyType: heatDetails.alloyType,
        date: heatDetails.dateTs,
        furnaceNo: heatDetails.furnaceNo,
        operatorName: heatDetails.operatorName,
        supervisorName: heatDetails.supervisorName,
        shiftStartTime: heatDetails.shiftStartTime,
        shiftStartPeriod: heatDetails.shiftStartPeriod,
        shiftEndTime: heatDetails.shiftEndTime,
        shiftEndPeriod: heatDetails.shiftEndPeriod,
        elements: qcElements,
        overallStatus,
      });

      onSaved(heatDetails.heatNo);
      onClose();
    } catch (err: unknown) {
      console.error('Failed to submit QC entry:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit quality control values.',
      );
    } finally {
      setSaving(false);
    }
  };

  const infoItems = heatDetails
    ? [
        { label: 'Heat No', value: heatDetails.heatNo },
        { label: 'Alloy Type', value: heatDetails.alloyType },
        { label: 'Production Date', value: heatDetails.dateDisplay },
        { label: 'Operator Name', value: heatDetails.operatorName },
        { label: 'Furnace No', value: heatDetails.furnaceNo },
        { label: 'Supervisor Name', value: heatDetails.supervisorName },
        { label: 'Shift', value: heatDetails.shiftDisplay, spanTwo: true },
      ]
    : [];

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: '16px', border: '1px solid #E2E8F0' } }}>
      <DialogTitle className="font-bold text-lg flex items-center justify-between gap-2 text-slate-900 px-6 py-4">
        <Box className="flex items-center gap-2.5">
          <ShieldPlus size={20} className="text-slate-900" />
          <span>Enter Quality Control Values — Heat #{notification?.heatNo}</span>
        </Box>
        {notification?.alloyType && (
          <Chip
            label={notification.alloyType}
            size="small"
            className="bg-slate-100 text-slate-800 border border-slate-200 font-semibold"
          />
        )}
      </DialogTitle>

      <DialogContent dividers sx={{ px: 3, py: 2.5 }}>
        {loadingContext ? (
          <Box className="flex items-center justify-center py-12 gap-3">
            <CircularProgress size={24} />
            <Typography className="text-sm text-slate-500">
              Fetching heat details & Alloy Master ranges...
            </Typography>
          </Box>
        ) : (
          <Box className="space-y-5">
            {error && <Alert severity="error">{error}</Alert>}
            {alloyMissingError && <Alert severity="warning">{alloyMissingError}</Alert>}

            {/* Notification Summary Banner */}
            {notification?.message && (
              <Alert severity="info" sx={{ py: 0.75, borderRadius: 2 }}>
                <Typography variant="body2" className="font-medium">
                  {notification.message}
                </Typography>
              </Alert>
            )}

            {/* Read-only Heat & Shift Details */}
            <Box>
              <Typography className="text-sm font-bold text-slate-700 mb-2.5 border-b border-slate-200 pb-1.5">
                Heat & Shift Details (Read-Only)
              </Typography>
              <Box className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-6 gap-y-4 bg-slate-50 border border-slate-200 rounded-xl px-5 py-4">
                {infoItems.map((item) => (
                  <Box
                    key={item.label}
                    className={item.spanTwo ? 'col-span-2 sm:col-span-1 md:col-span-2' : ''}
                  >
                    <Typography className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                      {item.label}
                    </Typography>
                    <Typography className="text-sm font-bold text-slate-800 mt-0.5 truncate">
                      {item.value || '—'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            {/* Element Analysis */}
            <Box>
              <Box className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-3 border-b border-slate-200 pb-1.5">
                <Typography className="text-sm font-bold text-slate-700">
                  Element Analysis (Enter Observed Values)
                </Typography>
                <Typography className="text-xs text-slate-500 font-medium">
                  {matchedAlloyLabel
                    ? `Ranges loaded from Alloy Master: ${matchedAlloyLabel}`
                    : 'Ranges loaded from Alloy Master'}
                </Typography>
              </Box>

              {elements.length > 0 && (
                <Grid container spacing={2}>
                  {elements.map((el, index) => {
                    const status = evaluateStatus(el.observedStr, el.minValue, el.maxValue);
                    const borderBg =
                      status === 'PASS'
                        ? 'border-emerald-300 bg-emerald-50/50'
                        : status === 'FAIL'
                          ? 'border-rose-300 bg-rose-50/50'
                          : 'border-slate-200 bg-slate-50/60';

                    return (
                      <Grid size={{ xs: 6, sm: 4, md: 3 }} key={el.element + index}>
                        <Box className={`p-3 rounded-lg border ${borderBg}`}>
                          <Box className="flex items-center justify-between mb-2">
                            <Typography className="text-xs font-bold text-slate-700">
                              {el.element} ({el.unit})
                            </Typography>
                            {status === 'PASS' ? (
                              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                                PASS
                              </span>
                            ) : status === 'FAIL' ? (
                              <span className="text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                                FAIL
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded">
                                ENTER
                              </span>
                            )}
                          </Box>

                          <TextField
                            size="small"
                            type="number"
                            fullWidth
                            placeholder="0.00"
                            value={el.observedStr}
                            onChange={(e) => handleObservedChange(index, e.target.value)}
                            slotProps={{
                              htmlInput: {
                                step: 'any',
                                style: {
                                  fontWeight: 700,
                                  fontSize: '0.92rem',
                                  textAlign: 'center',
                                },
                              },
                              input: {
                                style: {
                                  backgroundColor: '#fff',
                                },
                              },
                            }}
                          />

                          <Typography className="text-[11px] text-center text-slate-500 mt-2">
                            Range: {el.minValue} - {el.maxValue}
                          </Typography>
                        </Box>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Box>

            {/* Overall Result Preview */}
            {summary.allFilled && (
              <Box
                className={`p-3 rounded-lg border flex items-center justify-between ${
                  summary.overallStatus === 'PASS'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <Box className="flex items-center gap-2">
                  {summary.overallStatus === 'PASS' ? (
                    <CheckCircle2 size={18} className="text-emerald-600" />
                  ) : (
                    <AlertTriangle size={18} className="text-rose-600" />
                  )}
                  <Typography className="text-sm font-bold">
                    Overall QC Status: {summary.overallStatus}
                  </Typography>
                </Box>
                <Typography className="text-xs font-semibold">
                  {summary.passed}/{elements.length} elements within range
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions className="bg-slate-50 border-t border-slate-200" sx={{ px: 3, py: 2, gap: 1 }}>
        <Button
          onClick={onClose}
          disabled={saving}
          startIcon={<X size={16} />}
          className="text-slate-600"
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={saving || loadingContext || elements.length === 0}
          variant="contained"
          sx={{ backgroundColor: '#0B0F17', '&:hover': { backgroundColor: '#1E293B' } }}
          startIcon={
            saving ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />
          }
        >
          {saving ? 'Submitting...' : 'Submit Quality Check'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EnterQCDialog;
