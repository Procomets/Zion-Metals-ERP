import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Button, IconButton,
  Tooltip, CircularProgress, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl,
  InputLabel, Chip, InputAdornment, useTheme, useMediaQuery,
} from '@mui/material';
import {
  Truck, Plus, Trash2, RefreshCw, Search,
  ChevronLeft, ChevronRight, ArrowUpDown, Package,
  User, Car, FileText, X, AlertTriangle, Weight,
  Hash, Building2, Maximize2, Minimize2, ArrowLeft,
  ArrowRight, Check, CheckCircle2, Calendar, Layers,
  Info, QrCode, Scale,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import ExcelJS from 'exceljs';

import {
  fetchDispatches,
  addDispatch,
  updateDispatch,
  deleteDispatch,
} from '../services/dispatch.service';
import {
  getEmptyDispatchForm,
  type DispatchEntry,
  type DispatchFormData,
  type DispatchGstType,
} from '../types/dispatch.types';
import ExportExcelButton from '../../../components/common/ExportExcelButton';

import { fetchFinishedGoods } from '../../finishedGoods/services/finishedGoods.service';
import type { FinishedGoodEntry } from '../../finishedGoods/types/finishedGoods.types';

import { fetchVendors } from '../../vendorMaster/services/vendorMaster.service';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';

import { fetchProductionLedger } from '../../productionLedger/services/productionLedger.service';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';

import { fetchCostLedger } from '../../costLedger/services/costLedger.service';
import type { CostLedgerEntry } from '../../costLedger/types/costLedger.types';

import { useAuth } from '../../../context/AuthContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const THEME = '#0B0F17';

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmtDate = (ts: Timestamp | string | undefined | null): string => {
  if (!ts) return '—';
  const d = ts instanceof Timestamp ? ts.toDate() : new Date(ts as string);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const fmtKg = (v: number | undefined | null) =>
  v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' kg';
const fmtNum = (v: number | undefined | null, decimals = 1) => {
  if (v === undefined || v === null) return '—';
  return v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};


// ─── Customer Hover Popup ─────────────────────────────────────────────────────
const CustomerHoverPopup = ({ vendor }: { vendor: VendorMaster | undefined }) => {
  if (!vendor) return <Box sx={{ p: 1 }}><Typography sx={{ fontSize: '0.75rem', color: '#64748b' }}>Customer details not found</Typography></Box>;
  const addr = vendor.companyAddress;
  const fullAddr = [addr?.addressLine1, addr?.city, addr?.state, addr?.pinCode].filter(Boolean).join(', ');
  return (
    <Box sx={{ p: 1.5, minWidth: 260, maxWidth: 340 }}>
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1, mb: 1 }}>
        <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b' }}>{vendor.vendorName}</Typography>
        <Box sx={{ display: 'flex', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
          <Chip label={vendor.vendorCode} size="small" sx={{ fontSize: '0.65rem', height: 18, bgcolor: '#f1f5f9', color: '#0F3D5E', border: '1px solid #e2e8f0', fontWeight: 700 }} />
          <Chip label={vendor.vendorCategory} size="small" sx={{ fontSize: '0.65rem', height: 18, bgcolor: '#f0fdf4', color: '#15803d', fontWeight: 700 }} />
          <Chip label={vendor.status} size="small" sx={{ fontSize: '0.65rem', height: 18, bgcolor: vendor.status === 'Active' ? '#f0fdf4' : '#fef2f2', color: vendor.status === 'Active' ? '#15803d' : '#dc2626', fontWeight: 700 }} />
        </Box>
      </Box>
      {[
        fullAddr && ['Address', fullAddr],
        vendor.contactPersonName && ['Contact', vendor.contactPersonName],
        vendor.contactNumber && ['Phone', vendor.contactNumber],
        vendor.email && ['Email', vendor.email],
        vendor.gstNumber && ['GST', vendor.gstNumber],
        vendor.panNumber && ['PAN', vendor.panNumber],
        vendor.vendorType && ['Type', vendor.vendorType],
      ].filter(Boolean).map(([label, val]: any) => (
        <Box key={label} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', minWidth: 60 }}>{label}:</Typography>
          <Typography sx={{ fontSize: '0.7rem', color: '#1e293b', wordBreak: 'break-word' }}>{val}</Typography>
        </Box>
      ))}
    </Box>
  );
};

// ─── Heat Hover Popup ─────────────────────────────────────────────────────────
const HeatHoverPopup = ({
  heatNo,
  productionEntries,
  costEntries,
}: {
  heatNo: string;
  productionEntries: ProductionLedgerEntry[];
  costEntries: CostLedgerEntry[];
}) => {
  const prod = productionEntries.find((p) => p.heatNo === heatNo);
  const cost = costEntries.find((c) => c.heatNo === heatNo);

  if (!prod) {
    return (
      <Box sx={{ p: 1, minWidth: 200 }}>
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#ef4444' }}>
          Production ledger entry not found for heat {heatNo}
        </Typography>
      </Box>
    );
  }

  const dateStr = prod.date
    ? (prod.date instanceof Timestamp ? prod.date.toDate() : new Date(prod.date as string)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  const materials = cost?.materials || prod.materials || [];

  const totalProductionCost = cost
    ? (cost.totalProductionCost ?? (cost.totalProductionCostPerKg ?? cost.productionCostPerKg ?? 0) * (cost.goodIngotsKg ?? 0))
    : 0;

  return (
    <Box sx={{ p: 1.5, minWidth: 280, maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Header */}
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        <Typography sx={{ fontWeight: 800, color: '#1e293b', fontSize: '0.85rem' }}>
          Heat No: <span style={{ color: '#1565C0' }}>{heatNo}</span>
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
          <Typography sx={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
            Date: {dateStr}
          </Typography>
          <Typography sx={{ fontSize: '0.7rem', color: '#2e7d32', fontWeight: 700 }}>
            Efficiency: {prod.efficiencyPercentage !== undefined ? `${prod.efficiencyPercentage.toFixed(2)}%` : '—'}
          </Typography>
        </Box>
      </Box>

      {/* Materials Table */}
      <Box>
        <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.75 }}>
          Material Breakdown
        </Typography>
        {materials.length === 0 ? (
          <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontStyle: 'italic' }}>
            No materials recorded.
          </Typography>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.7rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                <th style={{ paddingBottom: 4, fontWeight: 700, color: '#64748b' }}>Material</th>
                <th style={{ paddingBottom: 4, textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Qty</th>
                <th style={{ paddingBottom: 4, textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Rate</th>
                <th style={{ paddingBottom: 4, textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m: any, idx) => {
                const qty = m.weightKg ?? 0;
                const rate = m.ratePerKg ?? m.rate ?? 0;
                const amt = m.amount ?? (qty * rate);
                if (qty === 0) return null;
                return (
                  <tr key={m.materialId || idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ paddingTop: 3, paddingBottom: 3, fontWeight: 600, color: '#334155' }}>{m.materialCode || m.materialName}</td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, textAlign: 'right', fontFamily: 'monospace', color: '#475569' }}>{qty.toLocaleString()} kg</td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, textAlign: 'right', fontFamily: 'monospace', color: '#64748b' }}>{rate > 0 ? `₹${rate.toFixed(1)}` : '—'}</td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, color: '#1e293b' }}>{amt > 0 ? `₹${amt.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Box>

      {/* Production Cost Summary */}
      <Box sx={{ borderTop: '1px solid #e2e8f0', pt: 1 }}>
        <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.75 }}>
          Cost Summary
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
            <span style={{ color: '#64748b', fontWeight: 500 }}>Total Prod. Cost:</span>
            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1e293b' }}>
              {totalProductionCost > 0 ? `₹${totalProductionCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}
            </span>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
            <span style={{ color: '#64748b', fontWeight: 500 }}>Prod. Cost per Kg:</span>
            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1565C0' }}>
              {cost?.totalProductionCostPerKg ? `₹${cost.totalProductionCostPerKg.toLocaleString('en-IN')}/kg` : (cost?.productionCostPerKg ? `₹${cost.productionCostPerKg.toLocaleString('en-IN')}/kg` : '—')}
            </span>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};


// ─── Dispatch Dialog ──────────────────────────────────────────────────────────
interface DispatchDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (form: DispatchFormData) => Promise<void>;
  initial?: DispatchEntry | null;
  finishedGoods: FinishedGoodEntry[];
  customers: VendorMaster[];
  saving: boolean;
}

const DispatchDialog = ({ open, onClose, onSave, initial, finishedGoods, customers, saving }: DispatchDialogProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const emptyForm = (): DispatchFormData => getEmptyDispatchForm();

  const [form, setForm] = useState<DispatchFormData>(emptyForm());
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [previewTab, setPreviewTab] = useState<'invoice' | 'dc'>('invoice');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Available heats for dispatch (manuallyApproved, remaining > 0)
  const availableHeats = useMemo(() =>
    finishedGoods.filter((fg) => fg.manuallyApproved === true && (fg.remainingWeightKg ?? 0) > 0),
    [finishedGoods]
  );

  // Distinct alloys from finished goods inventory (plus initial alloy when editing)
  const availableAlloys = useMemo(() => {
    const set = new Set<string>();
    availableHeats.forEach((fg) => {
      if (fg.alloyType) set.add(fg.alloyType);
    });
    if (initial?.alloyType) set.add(initial.alloyType);
    return Array.from(set).sort();
  }, [availableHeats, initial]);

  // All heat options for the currently selected alloy (preserving existing items during Edit)
  const heatsForSelectedAlloy = useMemo(() => {
    if (!form.alloyType) return [];
    const byId = new Map<string, {
      finishedGoodsId: string;
      heatNo: string;
      availableWeightKg: number;
      availablePieces: number;
    }>();

    availableHeats
      .filter((fg) => fg.alloyType === form.alloyType)
      .forEach((fg) => {
        byId.set(fg.id, {
          finishedGoodsId: fg.id,
          heatNo: fg.heatNo,
          availableWeightKg: fg.remainingWeightKg ?? 0,
          availablePieces: fg.remainingPieces ?? 0,
        });
      });

    if (initial && initial.alloyType === form.alloyType) {
      initial.dispatchItems.forEach((item) => {
        if (!byId.has(item.finishedGoodsId)) {
          byId.set(item.finishedGoodsId, {
            finishedGoodsId: item.finishedGoodsId,
            heatNo: item.heatNo,
            availableWeightKg: item.availableWeightKg ?? 0,
            availablePieces: item.availablePieces ?? 0,
          });
        }
      });
    }

    return Array.from(byId.values());
  }, [availableHeats, form.alloyType, initial]);

  useEffect(() => {
    if (open) {
      if (initial) {
        setForm({
          dispatchDate: initial.dispatchDate instanceof Timestamp
            ? initial.dispatchDate.toDate().toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
          customerId: initial.customerId,
          customerName: initial.customerName,
          alloyType: initial.alloyType,
          dispatchItems: initial.dispatchItems.map((i) => ({
            ...i,
            dispatchWeightKg: i.dispatchWeightKg,
            dispatchPieces: i.dispatchPieces,
          })),
          vehicleNumber: initial.vehicleNumber,
          driverName: initial.driverName,
          remarks: initial.remarks,
          sellingPricePerKg: initial.sellingPricePerKg ?? '',
          gstType: initial.gstType ?? 'CGST_SGST',
          cgstRate: initial.cgstRate ?? 9,
          sgstRate: initial.sgstRate ?? 9,
          igstRate: initial.igstRate ?? 0,
          paymentTerms: initial.paymentTerms || 'IMMEDIATE',
          buyerOrderNo: initial.buyerOrderNo || '',
          buyerOrderDate: initial.buyerOrderDate || '',
          dispatchedThrough: initial.dispatchedThrough || 'BY ROAD',
          destination: initial.destination || '',
          billOfLadingNo: initial.billOfLadingNo || '',
          termsOfDelivery: initial.termsOfDelivery || '',
          transporterName: initial.transporterName || '',
          approxDistanceKm: initial.approxDistanceKm ?? '',
        });
      } else {
        setForm(emptyForm());
      }
      setStep(1);
      setErrors({});
    }
  }, [open, initial]);

  const toggleHeat = (heat: {
    finishedGoodsId: string;
    heatNo: string;
    availableWeightKg: number;
    availablePieces: number;
  }) => {
    setForm((prev) => {
      const exists = prev.dispatchItems.some((i) => i.finishedGoodsId === heat.finishedGoodsId);
      if (exists) {
        return {
          ...prev,
          dispatchItems: prev.dispatchItems.filter((i) => i.finishedGoodsId !== heat.finishedGoodsId),
        };
      }
      const existingInitial = initial?.dispatchItems.find(
        (i) => i.finishedGoodsId === heat.finishedGoodsId
      );
      return {
        ...prev,
        dispatchItems: [
          ...prev.dispatchItems,
          existingInitial
            ? { ...existingInitial }
            : {
                finishedGoodsId: heat.finishedGoodsId,
                heatNo: heat.heatNo,
                availableWeightKg: heat.availableWeightKg,
                availablePieces: heat.availablePieces,
                dispatchWeightKg: '',
                dispatchPieces: '',
              },
        ],
      };
    });
  };

  const updateItem = (idx: number, field: 'dispatchWeightKg' | 'dispatchPieces', val: string) => {
    setForm((prev) => {
      const items = [...prev.dispatchItems];
      items[idx] = { ...items[idx], [field]: val === '' ? '' : Number(val) };
      return { ...prev, dispatchItems: items };
    });
  };

  const totalWeight = useMemo(
    () => form.dispatchItems.reduce((s, i) => s + (Number(i.dispatchWeightKg) || 0), 0),
    [form.dispatchItems]
  );
  const totalPieces = useMemo(
    () => form.dispatchItems.reduce((s, i) => s + (Number(i.dispatchPieces) || 0), 0),
    [form.dispatchItems]
  );

  const selectedVendor = useMemo(
    () => customers.find((c) => c.id === form.customerId),
    [customers, form.customerId]
  );

  const step1Valid = Boolean(form.customerId && form.alloyType && form.dispatchDate);
  const step2Valid = form.dispatchItems.length > 0;
  const step3Valid =
    form.dispatchItems.length > 0 &&
    form.dispatchItems.every((item) => {
      const wt = Number(item.dispatchWeightKg);
      const pcs = Number(item.dispatchPieces);
      return (
        item.dispatchWeightKg !== '' &&
        item.dispatchPieces !== '' &&
        wt > 0 &&
        wt <= item.availableWeightKg &&
        pcs > 0 &&
        pcs <= item.availablePieces
      );
    });
  const step4Valid = Boolean(
    form.vehicleNumber.trim() &&
    form.driverName.trim() &&
    form.sellingPricePerKg !== '' &&
    Number(form.sellingPricePerKg) > 0
  );

  const billingCalc = useMemo(() => {
    const rate = Number(form.sellingPricePerKg) || 0;
    const taxable = totalWeight * rate;
    const cgstRate = form.gstType === 'CGST_SGST' ? 9 : form.gstType === 'CUSTOM_GST' ? Number(form.cgstRate) || 0 : 0;
    const sgstRate = form.gstType === 'CGST_SGST' ? 9 : form.gstType === 'CUSTOM_GST' ? Number(form.sgstRate) || 0 : 0;
    const igstRate = form.gstType === 'IGST' ? 18 : form.gstType === 'CUSTOM_GST' ? Number(form.igstRate) || 0 : 0;
    const cgstAmt = (taxable * cgstRate) / 100;
    const sgstAmt = (taxable * sgstRate) / 100;
    const igstAmt = (taxable * igstRate) / 100;
    const totalTax = cgstAmt + sgstAmt + igstAmt;
    const grandTotal = Math.round(taxable + totalTax);
    return { rate, taxable, cgstRate, sgstRate, igstRate, cgstAmt, sgstAmt, igstAmt, totalTax, grandTotal };
  }, [totalWeight, form.sellingPricePerKg, form.gstType, form.cgstRate, form.sgstRate, form.igstRate]);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.dispatchDate) e.dispatchDate = 'Required';
    if (!form.customerId) e.customerId = 'Select a customer';
    if (form.dispatchItems.length === 0) e.items = 'Add at least one heat';
    form.dispatchItems.forEach((item, idx) => {
      const wt = Number(item.dispatchWeightKg);
      const pcs = Number(item.dispatchPieces);
      if (!wt || wt <= 0) e[`wt_${idx}`] = 'Required';
      if (wt > item.availableWeightKg) e[`wt_${idx}`] = `Exceeds available (Max ${item.availableWeightKg} kg)`;
      if (!pcs || pcs <= 0) e[`pcs_${idx}`] = 'Required';
      if (pcs > item.availablePieces) e[`pcs_${idx}`] = `Exceeds available (Max ${item.availablePieces} pcs)`;
    });
    if (!form.vehicleNumber.trim()) e.vehicleNumber = 'Required';
    if (!form.driverName.trim()) e.driverName = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    await onSave(form);
  };

  const formattedDispatchDate = useMemo(() => {
    if (!form.dispatchDate) return '—';
    const d = new Date(`${form.dispatchDate}T00:00:00`);
    return isNaN(d.getTime())
      ? form.dispatchDate
      : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, [form.dispatchDate]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullWidth
      fullScreen={isMobile}
      slotProps={{
        paper: {
          sx: {
            width: '100%',
            maxWidth: isMobile ? '100%' : step === 5 ? 920 : 760,
            height: isMobile ? '100vh' : '86vh',
            maxHeight: isMobile ? '100vh' : '92vh',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: isMobile ? 0 : '10px',
            bgcolor: '#f8fafc',
          },
        },
      }}
    >
      {/* Header */}
      <DialogTitle sx={{ px: 2.5, py: 1.75, bgcolor: '#ffffff', borderBottom: '1px solid #f1f5f9' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <IconButton
              size="small"
              onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5) : onClose())}
              sx={{ color: '#0f172a' }}
            >
              <ArrowLeft size={18} />
            </IconButton>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a', lineHeight: 1.2 }}>
                {initial ? 'Edit Dispatch' : 'New Dispatch'}
              </Typography>
              <Typography sx={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 500 }}>
                Outward Logistics
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            {step > 1 && (
              <Button
                size="small"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)}
                sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.82rem', color: '#0f172a', minWidth: 'auto' }}
              >
                Back
              </Button>
            )}
            <IconButton onClick={onClose} size="small" sx={{ color: '#64748b' }}>
              <X size={18} />
            </IconButton>
          </Box>
        </Box>
      </DialogTitle>

      {/* 5-Step Horizontal Progress Bar */}
      <Box sx={{ bgcolor: '#ffffff', px: 3, py: 1.75, borderBottom: '1px solid #e2e8f0' }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          {([1, 2, 3, 4, 5] as const).map((s, idx) => {
            const completed = s < step;
            const active = s === step;
            return (
              <Box key={s} sx={{ display: 'flex', alignItems: 'center', flex: idx < 4 ? 1 : 'initial' }}>
                <Box
                  onClick={() => { if (completed) setStep(s); }}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: completed ? 'pointer' : 'default',
                    bgcolor: completed ? '#15803d' : active ? THEME : '#f1f5f9',
                    color: completed || active ? '#ffffff' : '#64748b',
                    flexShrink: 0,
                    transition: 'all 0.2s',
                  }}
                >
                  {completed ? <Check size={14} strokeWidth={2.75} /> : s}
                </Box>
                {idx < 3 && (
                  <Box
                    sx={{
                      flex: 1,
                      height: '2px',
                      mx: 1,
                      bgcolor: completed ? '#16a34a' : '#e2e8f0',
                      transition: 'background-color 0.2s',
                    }}
                  />
                )}
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Step Content */}
      <DialogContent sx={{ p: 2.25, flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1.75 }}>
        {/* ── STEP 1: Vendor Selection, Alloy Type, Dispatch Date ── */}
        {step === 1 && (
          <>
            {/* Vendor Selection Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
                <Box sx={{ width: 28, height: 28, borderRadius: '6px', bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={15} color="#475569" />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  Vendor Selection
                </Typography>
              </Box>

              <FormControl fullWidth size="small" error={!!errors.customerId}>
                <InputLabel>Vendor Code</InputLabel>
                <Select
                  label="Vendor Code"
                  value={form.customerId}
                  onChange={(e) => {
                    const vendor = customers.find((c) => c.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      customerId: e.target.value as string,
                      customerName: vendor?.vendorName ?? '',
                    }));
                  }}
                  startAdornment={
                    <InputAdornment position="start" sx={{ mr: 0.75 }}>
                      <QrCode size={16} color="#475569" />
                    </InputAdornment>
                  }
                  renderValue={(val) => {
                    const vendor = customers.find((c) => c.id === val);
                    if (!vendor) return '';
                    return `${vendor.vendorCode}${vendor.vendorName ? ` · ${vendor.vendorName}` : ''}`;
                  }}
                  sx={{ borderRadius: '6px' }}
                >
                  {customers.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      <Box>
                        <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
                          {c.vendorCode} — {c.vendorName}
                        </Typography>
                        {c.companyAddress?.city && (
                          <Typography sx={{ fontSize: '0.7rem', color: '#64748b' }}>
                            {c.companyAddress.city}
                          </Typography>
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
                {errors.customerId && (
                  <Typography sx={{ fontSize: '0.7rem', color: '#d32f2f', mt: 0.5, ml: 1 }}>
                    {errors.customerId}
                  </Typography>
                )}
              </FormControl>
            </Box>

            {/* Alloy Type Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
                <Box sx={{ width: 28, height: 28, borderRadius: '6px', bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Layers size={15} color="#475569" />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  Alloy Type
                </Typography>
              </Box>
              <Typography sx={{ fontSize: '0.78rem', color: '#64748b', mb: 1.5 }}>
                Select an alloy from the finished goods inventory.
              </Typography>

              {availableAlloys.length === 0 ? (
                <Box sx={{ py: 2, px: 1.5, bgcolor: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1', textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '0.78rem', color: '#64748b' }}>
                    No approved finished goods available in stock
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {availableAlloys.map((alloy) => {
                    const selected = form.alloyType === alloy;
                    return (
                      <Button
                        key={alloy}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            alloyType: alloy,
                            dispatchItems: p.alloyType === alloy ? p.dispatchItems : [],
                          }))
                        }
                        size="small"
                        startIcon={selected ? <Check size={14} strokeWidth={2.5} /> : undefined}
                        sx={{
                          borderRadius: '6px',
                          px: 1.75,
                          py: 0.65,
                          textTransform: 'none',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          bgcolor: selected ? '#eff6ff' : '#ffffff',
                          color: selected ? '#1d4ed8' : '#334155',
                          border: selected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                          '&:hover': {
                            bgcolor: selected ? '#dbeafe' : '#f8fafc',
                          },
                        }}
                      >
                        {alloy}
                      </Button>
                    );
                  })}
                </Box>
              )}
            </Box>

            {/* Dispatch Date Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
                <Box sx={{ width: 28, height: 28, borderRadius: '6px', bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Calendar size={15} color="#475569" />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  Dispatch Date
                </Typography>
              </Box>
              <TextField
                fullWidth
                label="Date"
                type="date"
                size="small"
                value={form.dispatchDate}
                onChange={(e) => setForm((p) => ({ ...p, dispatchDate: e.target.value }))}
                error={!!errors.dispatchDate}
                helperText={errors.dispatchDate}
                slotProps={{
                  inputLabel: { shrink: true },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Calendar size={16} color="#475569" />
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
              />
            </Box>
          </>
        )}

        {/* ── STEP 2: Heat Selection ── */}
        {step === 2 && (
          <>
            <Box
              sx={{
                bgcolor: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                px: 1.75,
                py: 1.25,
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
              }}
            >
              <Info size={17} color="#475569" style={{ flexShrink: 0 }} />
              <Typography sx={{ fontSize: '0.82rem', color: '#334155', lineHeight: 1.4 }}>
                Select heat numbers for <strong>{form.alloyType}</strong>. You can select multiple heats.
              </Typography>
            </Box>

            {heatsForSelectedAlloy.length === 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 4, bgcolor: '#ffffff', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                <Package size={28} color="#94a3b8" />
                <Typography sx={{ fontSize: '0.84rem', color: '#64748b', mt: 1 }}>
                  No heats available for {form.alloyType}
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {heatsForSelectedAlloy.map((heat) => {
                  const selected = form.dispatchItems.some(
                    (i) => i.finishedGoodsId === heat.finishedGoodsId
                  );
                  return (
                    <Box
                      key={heat.finishedGoodsId}
                      onClick={() => toggleHeat(heat)}
                      sx={{
                        bgcolor: '#ffffff',
                        border: selected ? `1.5px solid ${THEME}` : '1px solid #e2e8f0',
                        borderRadius: '8px',
                        px: 1.75,
                        py: 1.35,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        cursor: 'pointer',
                        transition: 'border-color 0.15s',
                        '&:hover': { borderColor: selected ? THEME : '#94a3b8' },
                      }}
                    >
                      <Box
                        sx={{
                          width: 20,
                          height: 20,
                          borderRadius: '4px',
                          bgcolor: selected ? THEME : '#ffffff',
                          border: selected ? `1.5px solid ${THEME}` : '1.5px solid #cbd5e1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {selected && <Check size={13} strokeWidth={3} color="#ffffff" />}
                      </Box>
                      <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', mb: 0.25 }}>
                          Heat #{heat.heatNo}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#64748b' }}>
                            <Scale size={13} />
                            <Typography sx={{ fontSize: '0.78rem', fontWeight: 500 }}>
                              {heat.availableWeightKg.toFixed(1)} kg
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#64748b' }}>
                            <Package size={13} />
                            <Typography sx={{ fontSize: '0.78rem', fontWeight: 500 }}>
                              {heat.availablePieces} pcs
                            </Typography>
                          </Box>
                        </Box>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </>
        )}

        {/* ── STEP 3: Quantities & Live Stock Summary ── */}
        {step === 3 && (
          <>
            <Box
              sx={{
                bgcolor: '#fff7ed',
                border: '1px solid #fed7aa',
                borderRadius: '8px',
                px: 1.75,
                py: 1.25,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1.25,
              }}
            >
              <Info size={17} color="#c2410c" style={{ flexShrink: 0, marginTop: 2 }} />
              <Typography sx={{ fontSize: '0.8rem', color: '#c2410c', fontWeight: 500, lineHeight: 1.4 }}>
                Enter dispatch weight and pieces for each selected heat. Values cannot exceed available stock.
              </Typography>
            </Box>

            {form.dispatchItems.map((item, idx) => {
              const wtStr = item.dispatchWeightKg;
              const pcsStr = item.dispatchPieces;
              const wtNum = Number(wtStr);
              const pcsNum = Number(pcsStr);
              const wtExceeds = wtStr !== '' && wtNum > item.availableWeightKg;
              const wtInvalid = wtStr !== '' && wtNum <= 0;
              const pcsExceeds = pcsStr !== '' && pcsNum > item.availablePieces;
              const pcsInvalid = pcsStr !== '' && pcsNum <= 0;

              return (
                <Box
                  key={item.finishedGoodsId}
                  sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                      Heat #{item.heatNo}
                    </Typography>
                    <Typography sx={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 500 }}>
                      Avail: {item.availableWeightKg.toFixed(1)} kg | {item.availablePieces} pcs
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                    <TextField
                      size="small"
                      type="number"
                      label="Dispatch Weight (kg)"
                      placeholder="Dispatch Weight (kg)"
                      value={item.dispatchWeightKg}
                      onChange={(e) => updateItem(idx, 'dispatchWeightKg', e.target.value)}
                      error={wtExceeds || wtInvalid || !!errors[`wt_${idx}`]}
                      helperText={
                        wtExceeds
                          ? 'Exceeds available'
                          : wtInvalid
                          ? 'Must be > 0'
                          : errors[`wt_${idx}`] || ''
                      }
                      slotProps={{
                        htmlInput: { min: 0, max: item.availableWeightKg, step: 0.1 },
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <Typography sx={{ fontSize: '0.78rem', color: '#64748b' }}>kg</Typography>
                            </InputAdornment>
                          ),
                        },
                      }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                    />

                    <TextField
                      size="small"
                      type="number"
                      label="Dispatch Pieces"
                      placeholder="Dispatch Pieces"
                      value={item.dispatchPieces}
                      onChange={(e) => updateItem(idx, 'dispatchPieces', e.target.value)}
                      error={pcsExceeds || pcsInvalid || !!errors[`pcs_${idx}`]}
                      helperText={
                        pcsExceeds
                          ? 'Exceeds available'
                          : pcsInvalid
                          ? 'Must be > 0'
                          : errors[`pcs_${idx}`] || ''
                      }
                      slotProps={{
                        htmlInput: { min: 0, max: item.availablePieces, step: 1 },
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <Typography sx={{ fontSize: '0.78rem', color: '#64748b' }}>pcs</Typography>
                            </InputAdornment>
                          ),
                        },
                      }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                    />
                  </Box>
                </Box>
              );
            })}

            {/* Dispatch Summary Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2 }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', textAlign: 'center', mb: 1.25 }}>
                Dispatch Summary
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', alignItems: 'center' }}>
                <Box sx={{ textAlign: 'center', borderRight: '1px solid #e2e8f0', pr: 1 }}>
                  <Typography sx={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a' }}>
                    {totalWeight.toFixed(2)} kg
                  </Typography>
                  <Typography sx={{ fontSize: '0.74rem', color: '#64748b', mt: 0.25 }}>
                    Total Weight
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'center', pl: 1 }}>
                  <Typography sx={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a' }}>
                    {totalPieces}
                  </Typography>
                  <Typography sx={{ fontSize: '0.74rem', color: '#64748b', mt: 0.25 }}>
                    Total Pieces
                  </Typography>
                </Box>
              </Box>
            </Box>
          </>
        )}

        {/* ── STEP 4: Pricing, GST, Transport & Invoice/DC Details ── */}
        {step === 4 && (
          <>
            {/* Pricing & GST Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                Pricing &amp; GST
              </Typography>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Selling Price (₹ / kg)"
                  size="small"
                  value={form.sellingPricePerKg}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      sellingPricePerKg: e.target.value === '' ? '' : Number(e.target.value),
                    }))
                  }
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />

                <FormControl fullWidth size="small">
                  <InputLabel>GST Type</InputLabel>
                  <Select
                    label="GST Type"
                    value={form.gstType}
                    onChange={(e) => {
                      const gt = e.target.value as DispatchGstType;
                      setForm((p) => ({
                        ...p,
                        gstType: gt,
                        cgstRate: gt === 'CGST_SGST' ? 9 : gt === 'CUSTOM_GST' ? p.cgstRate : 0,
                        sgstRate: gt === 'CGST_SGST' ? 9 : gt === 'CUSTOM_GST' ? p.sgstRate : 0,
                        igstRate: gt === 'IGST' ? 18 : gt === 'CUSTOM_GST' ? p.igstRate : 0,
                      }));
                    }}
                    sx={{ borderRadius: '6px' }}
                  >
                    <MenuItem value="CGST_SGST">CGST + SGST (9% + 9%)</MenuItem>
                    <MenuItem value="IGST">IGST (18%)</MenuItem>
                    <MenuItem value="CUSTOM_GST">Customized GST</MenuItem>
                    <MenuItem value="NO_GST">No GST (0%)</MenuItem>
                  </Select>
                </FormControl>
              </Box>

              {form.gstType === 'CUSTOM_GST' && (
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1 }}>
                  <TextField
                    type="number"
                    label="CGST %"
                    size="small"
                    value={form.cgstRate}
                    onChange={(e) => setForm((p) => ({ ...p, cgstRate: e.target.value === '' ? '' : Number(e.target.value) }))}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                  />
                  <TextField
                    type="number"
                    label="SGST %"
                    size="small"
                    value={form.sgstRate}
                    onChange={(e) => setForm((p) => ({ ...p, sgstRate: e.target.value === '' ? '' : Number(e.target.value) }))}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                  />
                  <TextField
                    type="number"
                    label="IGST %"
                    size="small"
                    value={form.igstRate}
                    onChange={(e) => setForm((p) => ({ ...p, igstRate: e.target.value === '' ? '' : Number(e.target.value) }))}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                  />
                </Box>
              )}

              <Box sx={{ bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', p: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Taxable: <strong>₹{billingCalc.taxable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong> · GST: <strong>₹{billingCalc.totalTax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong>
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                  Total: ₹{billingCalc.grandTotal.toLocaleString('en-IN')}
                </Typography>
              </Box>
            </Box>

            {/* Transport & Invoice / DC Details Card */}
            <Box sx={{ bgcolor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Box sx={{ width: 28, height: 28, borderRadius: '6px', bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Car size={15} color="#475569" />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                  Transport &amp; Invoice / DC Details
                </Typography>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  required
                  label="Vehicle Number"
                  placeholder="e.g. TN517846"
                  size="small"
                  value={form.vehicleNumber}
                  onChange={(e) => setForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))}
                  error={!!errors.vehicleNumber}
                  helperText={errors.vehicleNumber}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
                <TextField
                  fullWidth
                  required
                  label="Driver Name"
                  size="small"
                  value={form.driverName}
                  onChange={(e) => setForm((p) => ({ ...p, driverName: e.target.value }))}
                  error={!!errors.driverName}
                  helperText={errors.driverName}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  label="Mode / Terms of Payment"
                  size="small"
                  value={form.paymentTerms}
                  onChange={(e) => setForm((p) => ({ ...p, paymentTerms: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
                <TextField
                  fullWidth
                  label="Dispatched Through"
                  size="small"
                  value={form.dispatchedThrough}
                  onChange={(e) => setForm((p) => ({ ...p, dispatchedThrough: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  label="Buyer's Order No."
                  size="small"
                  value={form.buyerOrderNo}
                  onChange={(e) => setForm((p) => ({ ...p, buyerOrderNo: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
                <TextField
                  fullWidth
                  type="date"
                  label="Buyer's Order Date"
                  size="small"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={form.buyerOrderDate}
                  onChange={(e) => setForm((p) => ({ ...p, buyerOrderDate: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  label="Destination"
                  placeholder="e.g. CHENNAI"
                  size="small"
                  value={form.destination}
                  onChange={(e) => setForm((p) => ({ ...p, destination: e.target.value.toUpperCase() }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
                <TextField
                  fullWidth
                  label="Bill of Lading / LR-RR No."
                  size="small"
                  value={form.billOfLadingNo}
                  onChange={(e) => setForm((p) => ({ ...p, billOfLadingNo: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
                <TextField
                  fullWidth
                  label="Transporter Name"
                  size="small"
                  value={form.transporterName}
                  onChange={(e) => setForm((p) => ({ ...p, transporterName: e.target.value }))}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
                <TextField
                  fullWidth
                  type="number"
                  label="Approx Distance (km)"
                  size="small"
                  value={form.approxDistanceKm}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      approxDistanceKm: e.target.value === '' ? '' : Number(e.target.value),
                    }))
                  }
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
                />
              </Box>

              <TextField
                fullWidth
                label="Terms of Delivery"
                size="small"
                value={form.termsOfDelivery}
                onChange={(e) => setForm((p) => ({ ...p, termsOfDelivery: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
              />

              <TextField
                fullWidth
                label="Remarks (optional)"
                size="small"
                value={form.remarks}
                onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '6px' } }}
              />
            </Box>
          </>
        )}

        {/* ── STEP 5: Preview Tax Invoice & Delivery Challan Before Dispatch ── */}
        {step === 5 && (
          <>
            <Box sx={{ display: 'flex', gap: 1, bgcolor: '#e2e8f0', p: 0.5, borderRadius: '8px' }}>
              <Button
                fullWidth
                size="small"
                onClick={() => setPreviewTab('invoice')}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  borderRadius: '6px',
                  bgcolor: previewTab === 'invoice' ? '#ffffff' : 'transparent',
                  color: '#0f172a',
                  boxShadow: previewTab === 'invoice' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                Tax Invoice Preview
              </Button>
              <Button
                fullWidth
                size="small"
                onClick={() => setPreviewTab('dc')}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  borderRadius: '6px',
                  bgcolor: previewTab === 'dc' ? '#ffffff' : 'transparent',
                  color: '#0f172a',
                  boxShadow: previewTab === 'dc' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                Delivery Challan (DC) Preview
              </Button>
            </Box>

            {previewTab === 'invoice' ? (
              <Box sx={{ bgcolor: '#ffffff', border: '1px solid #0f172a', p: 2, color: '#000000', fontSize: '0.72rem', fontFamily: 'Arial, sans-serif' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Box sx={{ width: 120 }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.92rem' }}>Tax Invoice</Typography>
                  <Typography sx={{ fontSize: '0.68rem', fontStyle: 'italic' }}>(ORIGINAL FOR RECIPIENT)</Typography>
                </Box>

                {/* Top Grid */}
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #000' }}>
                  {/* Left: Seller, Consignee, Buyer */}
                  <Box sx={{ borderRight: '1px solid #000', display: 'flex', flexDirection: 'column' }}>
                    <Box sx={{ p: 1, borderBottom: '1px solid #000' }}>
                      <Typography sx={{ fontWeight: 800, fontSize: '0.78rem' }}>ZION METALS</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>State Name : Tamil Nadu, Code : 33</Typography>
                    </Box>
                    <Box sx={{ p: 1, borderBottom: '1px solid #000' }}>
                      <Typography sx={{ fontSize: '0.65rem', color: '#334155' }}>Consignee (Ship to)</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.74rem' }}>{form.customerName || '—'}</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>
                        {[selectedVendor?.companyAddress?.addressLine1, selectedVendor?.companyAddress?.city, selectedVendor?.companyAddress?.state, selectedVendor?.companyAddress?.pinCode].filter(Boolean).join(', ') || '—'}
                      </Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>GSTIN/UIN : {selectedVendor?.gstNumber || '—'}</Typography>
                    </Box>
                    <Box sx={{ p: 1 }}>
                      <Typography sx={{ fontSize: '0.65rem', color: '#334155' }}>Buyer (Bill to)</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.74rem' }}>{form.customerName || '—'}</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>
                        {[selectedVendor?.companyAddress?.addressLine1, selectedVendor?.companyAddress?.city, selectedVendor?.companyAddress?.state, selectedVendor?.companyAddress?.pinCode].filter(Boolean).join(', ') || '—'}
                      </Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>GSTIN/UIN : {selectedVendor?.gstNumber || '—'}</Typography>
                    </Box>
                  </Box>

                  {/* Right: Invoice & Dispatch Metadata */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                    {[
                      ['Invoice No.', 'AUTO (ON SAVE)'],
                      ['Dated', formattedDispatchDate],
                      ['Delivery Note', 'AUTO (ON SAVE)'],
                      ['Mode/Terms of Payment', form.paymentTerms || 'IMMEDIATE'],
                      ['Reference No. & Date.', 'AUTO (DSP)'],
                      ['Other References', form.remarks || '—'],
                      ["Buyer's Order No.", form.buyerOrderNo || '—'],
                      ['Dated', form.buyerOrderDate || '—'],
                      ['Dispatch Doc No.', 'AUTO (DSP)'],
                      ['Delivery Note Date', formattedDispatchDate],
                      ['Dispatched through', form.dispatchedThrough || 'BY ROAD'],
                      ['Destination', form.destination || '—'],
                      ['Bill of Lading/LR-RR No.', form.billOfLadingNo || `dt. ${formattedDispatchDate}`],
                      ['Motor Vehicle No.', form.vehicleNumber || '—'],
                    ].map(([lbl, val], idx) => (
                      <Box
                        key={`${lbl}-${idx}`}
                        sx={{
                          p: 0.65,
                          borderBottom: '1px solid #000',
                          borderRight: idx % 2 === 0 ? '1px solid #000' : 'none',
                        }}
                      >
                        <Typography sx={{ fontSize: '0.62rem', color: '#334155' }}>{lbl}</Typography>
                        <Typography sx={{ fontSize: '0.69rem', fontWeight: 700 }}>{val}</Typography>
                      </Box>
                    ))}
                    <Box sx={{ gridColumn: '1 / -1', p: 0.65 }}>
                      <Typography sx={{ fontSize: '0.62rem', color: '#334155' }}>Terms of Delivery</Typography>
                      <Typography sx={{ fontSize: '0.69rem', fontWeight: 600 }}>{form.termsOfDelivery || '—'}</Typography>
                    </Box>
                  </Box>
                </Box>

                {/* Item Table */}
                <Box sx={{ border: '1px solid #000', borderTop: 'none' }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', borderBottom: '1px solid #000', fontWeight: 700, bgcolor: '#f8fafc' }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>Sl No.</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }}>Description of Goods</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>HSN/SAC</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Quantity</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Rate</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>per</Box>
                    <Box sx={{ p: 0.6, textAlign: 'right' }}>Amount</Box>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', minHeight: 80 }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>1</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.72rem' }}>ALUMINIUM INGOTS ({form.alloyType})</Typography>
                      {billingCalc.cgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', textAlign: 'right', mt: 1, fontWeight: 700 }}>CGST</Typography>}
                      {billingCalc.sgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', textAlign: 'right', fontWeight: 700 }}>SGST</Typography>}
                      {billingCalc.igstRate > 0 && <Typography sx={{ fontSize: '0.7rem', textAlign: 'right', mt: 1, fontWeight: 700 }}>IGST</Typography>}
                    </Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>7601</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right', fontWeight: 700 }}>{totalWeight.toFixed(3)} KGS</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>
                      <Typography sx={{ fontSize: '0.72rem' }}>{billingCalc.rate.toFixed(2)}</Typography>
                      {billingCalc.cgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1 }}>{billingCalc.cgstRate}</Typography>}
                      {billingCalc.sgstRate > 0 && <Typography sx={{ fontSize: '0.7rem' }}>{billingCalc.sgstRate}</Typography>}
                      {billingCalc.igstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1 }}>{billingCalc.igstRate}</Typography>}
                    </Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>
                      <Typography sx={{ fontSize: '0.72rem' }}>KGS</Typography>
                      {billingCalc.cgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1 }}>%</Typography>}
                      {billingCalc.sgstRate > 0 && <Typography sx={{ fontSize: '0.7rem' }}>%</Typography>}
                      {billingCalc.igstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1 }}>%</Typography>}
                    </Box>
                    <Box sx={{ p: 0.6, textAlign: 'right', fontWeight: 700 }}>
                      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700 }}>{billingCalc.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>
                      {billingCalc.cgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1, fontWeight: 700 }}>{billingCalc.cgstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>}
                      {billingCalc.sgstRate > 0 && <Typography sx={{ fontSize: '0.7rem', fontWeight: 700 }}>{billingCalc.sgstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>}
                      {billingCalc.igstRate > 0 && <Typography sx={{ fontSize: '0.7rem', mt: 1, fontWeight: 700 }}>{billingCalc.igstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>}
                    </Box>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', borderTop: '1px solid #000', fontWeight: 800 }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Total</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>{totalWeight.toFixed(3)} KGS</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, textAlign: 'right' }}>Rs. {billingCalc.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Box>
                  </Box>
                </Box>

                {/* Declaration & Signatory */}
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #000', borderTop: 'none' }}>
                  <Box sx={{ p: 0.8, borderRight: '1px solid #000' }}>
                    <Typography sx={{ fontSize: '0.65rem', textDecoration: 'underline', fontWeight: 700 }}>Declaration</Typography>
                    <Typography sx={{ fontSize: '0.65rem' }}>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</Typography>
                  </Box>
                  <Box sx={{ p: 0.8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 700 }}>for ZION METALS</Typography>
                    <Typography sx={{ fontSize: '0.65rem', mt: 2 }}>Authorised Signatory</Typography>
                  </Box>
                </Box>
              </Box>
            ) : (
              <Box sx={{ bgcolor: '#ffffff', border: '1px solid #0f172a', p: 2, color: '#000000', fontSize: '0.72rem', fontFamily: 'Arial, sans-serif' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Box sx={{ width: 120 }} />
                  <Typography sx={{ fontWeight: 800, fontSize: '0.92rem' }}>DELIVERY NOTE</Typography>
                  <Typography sx={{ fontSize: '0.68rem', fontStyle: 'italic' }}>(ORIGINAL FOR CONSIGNEE)</Typography>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #000' }}>
                  <Box sx={{ borderRight: '1px solid #000', display: 'flex', flexDirection: 'column' }}>
                    <Box sx={{ p: 1, borderBottom: '1px solid #000' }}>
                      <Typography sx={{ fontWeight: 800, fontSize: '0.78rem' }}>ZION METALS</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>State Name : Tamil Nadu, Code : 33</Typography>
                    </Box>
                    <Box sx={{ p: 1, borderBottom: '1px solid #000' }}>
                      <Typography sx={{ fontSize: '0.65rem', color: '#334155' }}>Consignee (Ship to)</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.74rem' }}>{form.customerName || '—'}</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>GSTIN/UIN : {selectedVendor?.gstNumber || '—'}</Typography>
                    </Box>
                    <Box sx={{ p: 1 }}>
                      <Typography sx={{ fontSize: '0.65rem', color: '#334155' }}>Buyer (Bill to)</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.74rem' }}>{form.customerName || '—'}</Typography>
                      <Typography sx={{ fontSize: '0.68rem' }}>GSTIN/UIN : {selectedVendor?.gstNumber || '—'}</Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                    {[
                      ['Delivery Note No.', 'AUTO (ON SAVE)'],
                      ['Dated', formattedDispatchDate],
                      ['Mode/Terms of Payment', form.paymentTerms || 'IMMEDIATE'],
                      ['Other References', form.remarks || '—'],
                      ['Reference No. & Date.', 'AUTO (DSP)'],
                      ["Buyer's Order No.", form.buyerOrderNo || '—'],
                      ['Dispatch Doc No.', 'AUTO (DSP)'],
                      ['Dated', form.buyerOrderDate || '—'],
                      ['Dispatched through', form.dispatchedThrough || 'BY ROAD'],
                      ['Destination', form.destination || '—'],
                      ['Bill of Lading/LR-RR No.', form.billOfLadingNo || `dt. ${formattedDispatchDate}`],
                      ['Motor Vehicle No.', form.vehicleNumber || '—'],
                    ].map(([lbl, val], idx) => (
                      <Box
                        key={`${lbl}-${idx}`}
                        sx={{
                          p: 0.65,
                          borderBottom: '1px solid #000',
                          borderRight: idx % 2 === 0 ? '1px solid #000' : 'none',
                        }}
                      >
                        <Typography sx={{ fontSize: '0.62rem', color: '#334155' }}>{lbl}</Typography>
                        <Typography sx={{ fontSize: '0.69rem', fontWeight: 700 }}>{val}</Typography>
                      </Box>
                    ))}
                    <Box sx={{ gridColumn: '1 / -1', p: 0.65 }}>
                      <Typography sx={{ fontSize: '0.62rem', color: '#334155' }}>Terms of Delivery</Typography>
                      <Typography sx={{ fontSize: '0.69rem', fontWeight: 600 }}>{form.termsOfDelivery || '—'}</Typography>
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ border: '1px solid #000', borderTop: 'none' }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', borderBottom: '1px solid #000', fontWeight: 700, bgcolor: '#f8fafc' }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>Sl No.</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }}>Description of Goods</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>HSN/SAC</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Quantity</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Rate</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>per</Box>
                    <Box sx={{ p: 0.6, textAlign: 'right' }}>Amount</Box>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', minHeight: 70 }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>1</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', fontWeight: 700 }}>ALUMINIUM INGOTS ({form.alloyType})</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>7601</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right', fontWeight: 700 }}>{totalWeight.toFixed(3)} KGS</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>{billingCalc.rate.toFixed(2)}</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'center' }}>KGS</Box>
                    <Box sx={{ p: 0.6, textAlign: 'right', fontWeight: 700 }}>{billingCalc.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Box>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 85px 75px 45px 95px', borderTop: '1px solid #000', fontWeight: 800 }}>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>Total</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000', textAlign: 'right' }}>{totalWeight.toFixed(3)} KGS</Box>
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, borderRight: '1px solid #000' }} />
                    <Box sx={{ p: 0.6, textAlign: 'right' }}>Rs. {billingCalc.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #000', borderTop: 'none' }}>
                  <Box sx={{ p: 0.8, borderRight: '1px solid #000' }}>
                    <Typography sx={{ fontSize: '0.68rem' }}>Recd. in Good Condition</Typography>
                  </Box>
                  <Box sx={{ p: 0.8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 700 }}>for ZION METALS</Typography>
                    <Typography sx={{ fontSize: '0.65rem', mt: 2 }}>Authorised Signatory</Typography>
                  </Box>
                </Box>
              </Box>
            )}
          </>
        )}
      </DialogContent>

      {/* Footer Navigation & Submit */}
      <DialogActions sx={{ px: 2.5, py: 1.75, bgcolor: '#ffffff', borderTop: '1px solid #e2e8f0', gap: 1.25 }}>
        {step > 1 && (
          <Button
            onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)}
            variant="outlined"
            startIcon={<ArrowLeft size={15} />}
            sx={{
              borderRadius: '6px',
              textTransform: 'none',
              fontWeight: 600,
              color: '#0f172a',
              borderColor: '#cbd5e1',
              py: 0.9,
              px: 2.25,
            }}
          >
            Back
          </Button>
        )}

        {step < 5 ? (
          <Button
            fullWidth={step === 1}
            variant="contained"
            disabled={
              (step === 1 && !step1Valid) ||
              (step === 2 && !step2Valid) ||
              (step === 3 && !step3Valid) ||
              (step === 4 && !step4Valid)
            }
            onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)}
            startIcon={<ArrowRight size={16} />}
            sx={{
              flex: step > 1 ? 1 : undefined,
              borderRadius: '6px',
              textTransform: 'none',
              fontWeight: 700,
              py: 1,
              bgcolor: THEME,
              '&:hover': { bgcolor: '#1e293b' },
              '&.Mui-disabled': { bgcolor: '#e2e8f0', color: '#94a3b8' },
            }}
          >
            Continue
          </Button>
        ) : (
          <Button
            fullWidth
            onClick={handleSave}
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={15} color="inherit" /> : <CheckCircle2 size={16} />}
            sx={{
              flex: 1,
              borderRadius: '6px',
              textTransform: 'none',
              fontWeight: 700,
              py: 1,
              bgcolor: THEME,
              '&:hover': { bgcolor: '#1e293b' },
            }}
          >
            {saving ? 'Saving…' : initial ? 'Update Dispatch' : 'Submit Dispatch'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

// ─── Delete Confirmation Dialog ───────────────────────────────────────────────
const DeleteConfirmDialog = ({
  open,
  dispatchNumber,
  onClose,
  onConfirm,
  deleting,
}: {
  open: boolean;
  dispatchNumber: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  deleting: boolean;
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="xs" 
      fullWidth 
      fullScreen={isMobile}
      slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3 } } }}
    >
    <DialogTitle sx={{ pb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <AlertTriangle size={20} color="#dc2626" />
        <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b' }}>Delete Dispatch</Typography>
      </Box>
    </DialogTitle>
    <DialogContent>
      <Typography sx={{ color: '#475569', fontSize: '0.875rem' }}>
        Are you sure you want to delete <strong>{dispatchNumber}</strong>? This will restore the dispatched weight/pieces back to the finished goods inventory.
      </Typography>
    </DialogContent>
    <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
        <Button onClick={onClose} variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          color="error"
          disabled={deleting}
          startIcon={deleting ? <CircularProgress size={13} color="inherit" /> : <Trash2 size={13} />}
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
        >
          {deleting ? 'Deleting…' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── KPI Card ─────────────────────────────────────────────────────────────────
const KpiCard = ({ label, value, sub }: { icon?: React.ReactNode; label: string; value: string; sub?: string; color?: string }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex-1 min-w-[200px]">
    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
    <p className="text-2xl font-bold text-slate-900 mt-1 leading-tight">{value}</p>
    {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
  </div>
);

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DispatchPage({ readOnly = false, noDelete = false }: { readOnly?: boolean; noDelete?: boolean }) {
  const { user, canEditModule, canDeleteModule } = useAuth();
  const canEdit = !readOnly && canEditModule('dispatch');
  const canDelete = !readOnly && !noDelete && canDeleteModule('dispatch');
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [tableMaximized, setTableMaximized] = useState(false);

  // Data
  const [dispatches, setDispatches] = useState<DispatchEntry[]>([]);
  const [finishedGoods, setFinishedGoods] = useState<FinishedGoodEntry[]>([]);
  const [customers, setCustomers] = useState<VendorMaster[]>([]);
  const [productionEntries, setProductionEntries] = useState<ProductionLedgerEntry[]>([]);
  const [costEntries, setCostEntries] = useState<CostLedgerEntry[]>([]);

  // UI state
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DispatchEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DispatchEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [alloyFilter, setAlloyFilter] = useState('');

  // Sort
  const [sortKey, setSortKey] = useState('dispatchDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [hoveredDispatchId, setHoveredDispatchId] = useState<string | null>(null);

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dispData, fgData, vendorData, prodData, costData] = await Promise.all([
        fetchDispatches(),
        fetchFinishedGoods(),
        fetchVendors(),
        fetchProductionLedger(),
        fetchCostLedger(),
      ]);
      setDispatches(dispData);
      setFinishedGoods(fgData);
      // Customers = vendors with category Customer or Both
      setCustomers(vendorData.filter((v) => v.vendorCategory === 'Customer' || v.vendorCategory === 'Both'));
      setProductionEntries(prodData);
      setCostEntries(costData);
    } catch (err) {
      console.error('Failed to load dispatch data', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(null), 3500); return () => clearTimeout(t); }
  }, [toast]);

  // ── Processed Dispatches ──────────────────────────────────────────────────
  const processedDispatches = useMemo(() => {
    return dispatches.map((d) => {
      const matchedVendor = customers.find(c =>
        c.id === d.customerId ||
        c.vendorCode.trim().toUpperCase() === (d.customerId || '').trim().toUpperCase() ||
        c.vendorCode.trim().toUpperCase() === (d.customerName || '').trim().toUpperCase()
      );
      return {
        ...d,
        customerName: matchedVendor ? matchedVendor.vendorName : (d.customerName || '—'),
        customerCode: matchedVendor ? matchedVendor.vendorCode : (d.customerId || '—'),
        vendor: matchedVendor,
      };
    });
  }, [dispatches, customers]);

  // ── Analytics ─────────────────────────────────────────────────────────────
  const analytics = useMemo(() => {
    const totalWeight = processedDispatches.reduce((s, d) => s + (d.totalDispatchWeightKg ?? 0), 0);
    const totalPieces = processedDispatches.reduce((s, d) => s + (d.totalDispatchPieces ?? 0), 0);
    const customerCounts: Record<string, number> = {};
    processedDispatches.forEach((d) => { customerCounts[d.customerName] = (customerCounts[d.customerName] || 0) + 1; });
    const topCustomer = Object.entries(customerCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    return { totalWeight, totalPieces, topCustomer };
  }, [processedDispatches]);

  // ── Filter / Sort / Paginate ──────────────────────────────────────────────
  const uniqueCustomers = useMemo(() => [...new Set(processedDispatches.map((d) => d.customerName).filter(Boolean))].sort(), [processedDispatches]);
  const uniqueAlloys = useMemo(() => [...new Set(processedDispatches.map((d) => d.alloyType).filter(Boolean))].sort(), [processedDispatches]);

  const filtered = useMemo(() => {
    let rows = [...processedDispatches];
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter((d) =>
        d.dispatchNumber?.toLowerCase().includes(q) ||
        d.customerName?.toLowerCase().includes(q) ||
        (d.customerCode && d.customerCode.toLowerCase().includes(q)) ||
        d.vehicleNumber?.toLowerCase().includes(q) ||
        d.driverName?.toLowerCase().includes(q) ||
        d.dispatchItems?.some((i) => i.heatNo?.toLowerCase().includes(q))
      );
    }
    if (customerFilter) rows = rows.filter((d) => d.customerName === customerFilter);
    if (alloyFilter) rows = rows.filter((d) => d.alloyType === alloyFilter);

    rows.sort((a, b) => {
      let av: any = a[sortKey as keyof typeof a];
      let bv: any = b[sortKey as keyof typeof b];
      if (av instanceof Timestamp) av = av.toMillis();
      if (bv instanceof Timestamp) bv = bv.toMillis();
      if (av == null) return 1;
      if (bv == null) return -1;
      return sortDir === 'asc' ? (av < bv ? -1 : 1) : (av > bv ? -1 : 1);
    });
    return rows;
  }, [processedDispatches, search, customerFilter, alloyFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
  };

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSave = async (form: DispatchFormData) => {
    setSaving(true);
    try {
      if (editTarget) {
        await updateDispatch(editTarget.id, form, user?.displayName ?? user?.email ?? 'Admin');
        setToast({ msg: 'Dispatch updated successfully', type: 'success' });
      } else {
        await addDispatch(form, dispatches, user?.displayName ?? user?.email ?? 'Admin');
        setToast({ msg: 'Dispatch created successfully', type: 'success' });
      }
      setDialogOpen(false);
      setEditTarget(null);
      await load();
    } catch (err) {
      console.error(err);
      setToast({ msg: 'Failed to save dispatch: ' + (err as any).message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDispatch(deleteTarget.id);
      setToast({ msg: `${deleteTarget.dispatchNumber} deleted`, type: 'success' });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setToast({ msg: 'Failed to delete dispatch', type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const openEdit = (d: DispatchEntry) => { setEditTarget(d); setDialogOpen(true); };

  const totals = useMemo(() => {
    return filtered.reduce((acc, d) => {
      acc.totalWeight += d.totalDispatchWeightKg || 0;
      acc.totalPieces += d.totalDispatchPieces || 0;
      return acc;
    }, { totalWeight: 0, totalPieces: 0 });
  }, [filtered]);

  const handleExportExcel = async () => {
    if (filtered.length === 0) return;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Dispatch Ledger');

    const columns: any[] = [
      { header: 'SI No', key: 'serialNo', width: 10 },
      { header: 'Dispatch No.', key: 'dispatchNo', width: 15 },
      { header: 'Date', key: 'date', width: 15, style: { numFmt: 'dd mmm yyyy' } },
      { header: 'Customer', key: 'customer', width: 25 },
      { header: 'Alloy', key: 'alloy', width: 15 },
      { header: 'Heat No.', key: 'heatNo', width: 15 },
      { header: 'Available Wt (Kg)', key: 'availWt', width: 15 },
      { header: 'Dispatched Wt (Kg)', key: 'dispWt', width: 15 },
      { header: 'Available Pcs', key: 'availPcs', width: 15 },
      { header: 'Dispatched Pcs', key: 'dispPcs', width: 15 },
      { header: 'Total Disp Wt (Kg)', key: 'totalDispWt', width: 18 },
      { header: 'Total Disp Pcs', key: 'totalDispPcs', width: 15 },
      { header: 'Vehicle / Driver', key: 'vehicleDriver', width: 25 },
      { header: 'Remarks', key: 'remarks', width: 25 }
    ];

    worksheet.columns = columns;

    const headerRow = worksheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFADD8E6' } };
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    let index = 1;
    filtered.forEach((d) => {
      const items = d.dispatchItems ?? [];
      const baseRow = {
        serialNo: index++,
        dispatchNo: d.dispatchNumber,
        date: d.dispatchDate instanceof Timestamp ? d.dispatchDate.toDate() : (d.dispatchDate ? new Date(d.dispatchDate) : null),
        customer: d.customerName,
        alloy: d.alloyType || '—',
        totalDispWt: d.totalDispatchWeightKg || 0,
        totalDispPcs: d.totalDispatchPieces || 0,
        vehicleDriver: `${d.vehicleNumber || '—'} / ${d.driverName || '—'}`,
        remarks: d.remarks || '—'
      };

      if (items.length === 0) {
        worksheet.addRow(baseRow);
      } else {
        items.forEach(item => {
          worksheet.addRow({
            ...baseRow,
            heatNo: item.heatNo,
            availWt: item.availableWeightKg || 0,
            dispWt: item.dispatchWeightKg || 0,
            availPcs: item.availablePieces || 0,
            dispPcs: item.dispatchPieces || 0,
          });
        });
      }
    });

    const totalRow = worksheet.addRow({
      serialNo: 'Total',
      dispWt: totals.totalWeight,
      dispPcs: totals.totalPieces,
      totalDispWt: totals.totalWeight,
      totalDispPcs: totals.totalPieces,
    });
    
    totalRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
      if (colNumber > 6) {
        cell.alignment = { horizontal: 'right' };
      }
    });

    let minDate: Date | null = null;
    let maxDate: Date | null = null;
    filtered.forEach(row => {
      const d = row.dispatchDate instanceof Timestamp ? row.dispatchDate.toDate() : (row.dispatchDate ? new Date(row.dispatchDate) : null);
      if (d) {
        if (!minDate || d < minDate) minDate = d;
        if (!maxDate || d > maxDate) maxDate = d;
      }
    });
    const formatDateForFile = (d: Date | null) => {
      if (!d) return '';
      return `${d.getDate().toString().padStart(2, '0')}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getFullYear()}`;
    };
    const dateRangeStr = (minDate && maxDate) 
      ? ` (${formatDateForFile(minDate)} to ${formatDateForFile(maxDate)})` 
      : '';
    const fileName = `Dispatch${dateRangeStr}.xlsx`;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
  };


  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ maxWidth: '100%' }}>
      <style>{`
        .dispatch-grid-table th,
        .dispatch-grid-table td {
          border-bottom: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
          border-right: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
        }
        .dispatch-grid-table th:last-child,
        .dispatch-grid-table td:last-child {
          border-right: none !important;
        }
      `}</style>
      {/* Toast */}
      {toast && (
        <Box sx={{
          position: 'fixed', top: 80, right: 24, zIndex: 9999,
          bgcolor: toast.type === 'success' ? '#f0fdf4' : '#fef2f2',
          border: `1px solid ${toast.type === 'success' ? '#86efac' : '#fca5a5'}`,
          color: toast.type === 'success' ? '#15803d' : '#dc2626',
          borderRadius: 2, px: 2.5, py: 1.25, fontWeight: 600, fontSize: '0.85rem',
          boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
          animation: 'fadeIn 0.2s ease',
        }}>
          {toast.msg}
        </Box>
      )}

      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">Dispatch Management</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Track all outgoing finished goods delivered to customers
          </p>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, width: { xs: '100%', sm: 'auto' }, alignItems: 'center' }}>
          <Tooltip title="Refresh">
            <span style={{ display: 'inline-flex' }}>
              <IconButton onClick={load} disabled={loading} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </IconButton>
            </span>
          </Tooltip>
          <ExportExcelButton
            onClick={handleExportExcel}
            sx={{ flexGrow: { xs: 1, sm: 0 } }}
          >
            Export Excel
          </ExportExcelButton>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<Plus size={16} />}
              onClick={() => { setEditTarget(null); setDialogOpen(true); }}
              sx={{ bgcolor: THEME, borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 2.5, flexGrow: { xs: 1, sm: 0 } }}
            >
              New Dispatch
            </Button>
          )}
        </Box>
      </Box>

      {/* KPI Cards */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <KpiCard icon={<Truck size={20} color="#0f172a" />} label="Total Dispatches" value={String(dispatches.length)} color="#64748b" />
        <KpiCard icon={<Weight size={20} color="#0f172a" />} label="Total Weight" value={analytics.totalWeight.toFixed(1) + ' kg'} color="#64748b" />
        <KpiCard icon={<Hash size={20} color="#0f172a" />} label="Total Pieces" value={String(analytics.totalPieces)} color="#64748b" />
        <KpiCard icon={<Building2 size={20} color="#059669" />} label="Top Customer" value={analytics.topCustomer} color="#059669" />
      </Box>

      {/* Filters */}
      <Card elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2.5, mb: 2 }}>
        <CardContent sx={{ p: '12px 16px !important' }}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: { xs: '1 1 100%', sm: '1 1 220px' }, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 1.5, px: 1.5, py: 0.5 }}>
              <Search size={14} color="#94a3b8" />
              <input
                placeholder="Search dispatch no., customer, vehicle, heat…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.82rem', width: '100%', color: '#1e293b' }}
              />
            </Box>
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 160 } }}>
              <InputLabel sx={{ fontSize: '0.8rem' }}>Customer</InputLabel>
              <Select
                label="Customer" value={customerFilter} onChange={(e) => { setCustomerFilter(e.target.value as string); setPage(1); }}
                sx={{ fontSize: '0.82rem' }}
              >
                <MenuItem value="">All Customers</MenuItem>
                {uniqueCustomers.map((c) => <MenuItem key={c} value={c} sx={{ fontSize: '0.82rem' }}>{c}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 130 } }}>
              <InputLabel sx={{ fontSize: '0.8rem' }}>Alloy</InputLabel>
              <Select
                label="Alloy" value={alloyFilter} onChange={(e) => { setAlloyFilter(e.target.value as string); setPage(1); }}
                sx={{ fontSize: '0.82rem' }}
              >
                <MenuItem value="">All Alloys</MenuItem>
                {uniqueAlloys.map((a) => <MenuItem key={a} value={a} sx={{ fontSize: '0.82rem' }}>{a}</MenuItem>)}
              </Select>
            </FormControl>
            {(search || customerFilter || alloyFilter) && (
              <Tooltip title="Clear filters">
                <IconButton size="small" onClick={() => { setSearch(''); setCustomerFilter(''); setAlloyFilter(''); setPage(1); }}>
                  <X size={14} />
                </IconButton>
              </Tooltip>
            )}
            <Typography sx={{ fontSize: '0.75rem', color: '#64748b', ml: 'auto' }}>
              {filtered.length} record{filtered.length !== 1 ? 's' : ''}
            </Typography>
          </Box>
        </CardContent>
      </Card>

      {tableMaximized && (
        <div
          onClick={() => setTableMaximized(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            zIndex: 1290,
          }}
        />
      )}

      {/* Table */}
      <Card 
        elevation={0} 
        sx={{ 
          border: '1px solid #e2e8f0', 
          borderRadius: 2.5,
          transition: 'all 0.2s ease',
          ...(tableMaximized && {
            position: 'fixed',
            top: '5vh',
            left: '5vw',
            width: '90vw',
            height: '90vh',
            zIndex: 1300,
            borderRadius: 3,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            bgcolor: 'background.paper',
          })
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, borderBottom: isDark ? '1px solid #2d3748' : '1px solid #e2e8f0', bgcolor: isDark ? '#1a2130' : '#f8fafc' }}>
          <Typography sx={{ fontWeight: 800, fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {tableMaximized ? 'Dispatch Records (Expanded View)' : 'Dispatch Records'}
          </Typography>
          <Tooltip title={tableMaximized ? "Close / Minimize" : "Maximize Table"}>
            <IconButton size="small" onClick={() => setTableMaximized(!tableMaximized)} sx={{ color: 'text.secondary' }}>
              {tableMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </IconButton>
          </Tooltip>
        </Box>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
            <CircularProgress size={28} sx={{ color: THEME }} />
          </Box>
        ) : paged.length === 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8 }}>
            <Truck size={40} color="#cbd5e1" />
            <Typography sx={{ color: '#94a3b8', mt: 1.5, fontWeight: 600 }}>No dispatches found</Typography>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Plus size={14} />}
              onClick={() => setDialogOpen(true)}
              sx={{ mt: 2, borderRadius: 2, textTransform: 'none', borderColor: THEME, color: THEME }}
            >
              Create First Dispatch
            </Button>
          </Box>
        ) : (
          <Box sx={{ overflowX: 'auto', maxHeight: tableMaximized ? 'calc(90vh - 120px)' : 'none' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }} className="dispatch-grid-table">
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0, zIndex: 10 }}>
                  <th rowSpan={2} style={{
                    padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', backgroundColor: '#f8fafc'
                  }}>
                    SI No
                  </th>
                  <th rowSpan={2} onClick={() => toggleSort('dispatchNumber')} style={{
                    padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', cursor: 'pointer', userSelect: 'none', backgroundColor: '#f8fafc'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Dispatch No.
                      <ArrowUpDown size={10} style={{ color: sortKey === 'dispatchNumber' ? THEME : '#94a3b8' }} />
                    </span>
                  </th>
                  <th rowSpan={2} onClick={() => toggleSort('dispatchDate')} style={{
                    padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', cursor: 'pointer', userSelect: 'none', backgroundColor: '#f8fafc'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Date
                      <ArrowUpDown size={10} style={{ color: sortKey === 'dispatchDate' ? THEME : '#94a3b8' }} />
                    </span>
                  </th>
                  <th rowSpan={2} onClick={() => toggleSort('customerName')} style={{
                    padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', cursor: 'pointer',
                    userSelect: 'none', backgroundColor: '#f8fafc', width: '200px', minWidth: '200px'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      Customer
                      <ArrowUpDown size={10} style={{ color: sortKey === 'customerName' ? THEME : '#94a3b8' }} />
                    </span>
                  </th>
                  <th rowSpan={2} style={{
                    padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', backgroundColor: '#f8fafc'
                  }}>
                    Alloy
                  </th>
                  <th colSpan={5} style={{
                    padding: '6px 14px', textAlign: 'center', fontWeight: 700, color: '#334155', backgroundColor: '#f1f5f9', fontSize: '0.7rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #cbd5e1',
                    borderRight: '1px solid #e2e8f0'
                  }}>
                    Dispatched Items
                  </th>
                  <th rowSpan={2} onClick={() => toggleSort('totalDispatchWeightKg')} style={{
                    padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', cursor: 'pointer', userSelect: 'none', backgroundColor: '#f8fafc'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                      Total Wt.
                      <ArrowUpDown size={10} style={{ color: sortKey === 'totalDispatchWeightKg' ? THEME : '#94a3b8' }} />
                    </span>
                  </th>
                  <th rowSpan={2} onClick={() => toggleSort('totalDispatchPieces')} style={{
                    padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', cursor: 'pointer', userSelect: 'none', backgroundColor: '#f8fafc'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                      Total Pcs.
                      <ArrowUpDown size={10} style={{ color: sortKey === 'totalDispatchPieces' ? THEME : '#94a3b8' }} />
                    </span>
                  </th>
                  <th rowSpan={2} style={{
                    padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    borderRight: '1px solid #e2e8f0', backgroundColor: '#f8fafc'
                  }}>
                    Vehicle / Driver
                  </th>
                  <th rowSpan={2} style={{
                    padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: '#475569', fontSize: '0.68rem',
                    whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc'
                  }}>
                    Actions
                  </th>
                </tr>
                <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', top: '34px', zIndex: 10 }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.62rem', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', textTransform: 'uppercase' }}>Heat No.</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.62rem', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', textTransform: 'uppercase' }}>Available Wt</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.62rem', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', textTransform: 'uppercase' }}>Dispatched Wt</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.62rem', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', textTransform: 'uppercase' }}>Available Pcs</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#475569', fontSize: '0.62rem', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', textTransform: 'uppercase' }}>Dispatched Pcs</th>
                </tr>
              </thead>
              <tbody>
                {paged.flatMap((d, idx) => {
                  const isEven = idx % 2 === 0;
                  const vendor = d.vendor;
                  const items = d.dispatchItems ?? [];
                  const isHovered = hoveredDispatchId === d.id;

                  if (items.length === 0) {
                    return (
                      <tr
                        key={d.id}
                        style={{
                          backgroundColor: isHovered ? '#f8fafc' : (isEven ? '#fff' : '#fcfcfd'),
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={() => setHoveredDispatchId(d.id)}
                        onMouseLeave={() => setHoveredDispatchId(null)}
                      >
                        <td style={{ padding: '10px 14px', textAlign: 'center', color: '#94a3b8', fontWeight: 700, fontFamily: 'monospace', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0F3D5E', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          {d.dispatchNumber}
                        </td>
                        <td style={{ padding: '10px 14px', color: '#475569', whiteSpace: 'nowrap', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle', fontWeight: 600 }}>
                          {fmtDate(d.dispatchDate)}
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          <Tooltip
                            arrow
                            placement="right"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  bgcolor: '#ffffff',
                                  color: '#1e293b',
                                  boxShadow: '0 10px 30px -5px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
                                  p: 0,
                                  borderRadius: 1.5,
                                  border: '1px solid #e2e8f0',
                                }
                              },
                              arrow: { sx: { color: '#ffffff', '&::before': { border: '1px solid #e2e8f0' } } }
                            }}
                            title={<CustomerHoverPopup vendor={vendor} />}
                          >
                            <Box sx={{ cursor: 'default' }}>
                              <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', lineHeight: 1.3 }}>
                                {d.customerName}
                              </Typography>
                              <Typography sx={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                                {d.customerCode} {vendor?.companyAddress?.city ? `· ${vendor.companyAddress.city}` : ''}
                              </Typography>
                            </Box>
                          </Tooltip>
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          <Chip label={d.alloyType || '—'} size="small" sx={{ fontSize: '0.7rem', fontWeight: 700, bgcolor: '#eff6ff', color: THEME, height: 22 }} />
                        </td>
                        {/* Split Cols (Empty) */}
                        <td style={{ padding: '10px 14px', color: '#94a3b8', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>—</td>
                        <td style={{ padding: '10px 14px', color: '#94a3b8', textAlign: 'right', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>—</td>
                        {/* Remaining cols */}
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: '#1e293b', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          {fmtKg(d.totalDispatchWeightKg)}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: '#1e293b', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          {d.totalDispatchPieces ?? '—'}
                        </td>
                        <td style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                            <Car size={12} color="#64748b" />
                            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b' }}>{d.vehicleNumber || '—'}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <User size={12} color="#94a3b8" />
                            <Typography sx={{ fontSize: '0.72rem', color: '#64748b' }}>{d.driverName || '—'}</Typography>
                          </Box>
                        </td>
                        {!readOnly && (
                          <td style={{ padding: '10px 14px', textAlign: 'center', borderBottom: '1px solid #e2e8f0', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                            <div className="inline-flex items-center gap-1.5">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(d)}
                                  className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Edit
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(d)}
                                  className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  Delete
                                </button>
                              )}
                              {!canEdit && !canDelete && (
                                <span className="text-[11px] text-slate-400">Locked</span>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  }

                  return items.map((item, mi) => {
                    const isFirst = mi === 0;
                    return (
                      <tr
                        key={`${d.id}-${mi}`}
                        style={{
                          backgroundColor: isHovered ? '#f8fafc' : (isEven ? '#fff' : '#fcfcfd'),
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={() => setHoveredDispatchId(d.id)}
                        onMouseLeave={() => setHoveredDispatchId(null)}
                      >
                        {isFirst && (
                          <>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', textAlign: 'center', color: '#94a3b8', fontWeight: 700, fontFamily: 'monospace', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              {(page - 1) * pageSize + idx + 1}
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', fontWeight: 700, color: '#0F3D5E', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              {d.dispatchNumber}
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', color: '#475569', whiteSpace: 'nowrap', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle', fontWeight: 600 }}>
                              {fmtDate(d.dispatchDate)}
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              <Tooltip
                                arrow
                                placement="right"
                                slotProps={{
                                  tooltip: {
                                    sx: {
                                      bgcolor: '#ffffff',
                                      color: '#1e293b',
                                      boxShadow: '0 10px 30px -5px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
                                      p: 0,
                                      borderRadius: 1.5,
                                      border: '1px solid #e2e8f0',
                                    }
                                  },
                                  arrow: { sx: { color: '#ffffff', '&::before': { border: '1px solid #e2e8f0' } } }
                                }}
                                title={<CustomerHoverPopup vendor={vendor} />}
                              >
                                <Box sx={{ cursor: 'default' }}>
                                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', lineHeight: 1.3 }}>
                                    {d.customerName}
                                  </Typography>
                                  <Typography sx={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                                    {d.customerCode} {vendor?.companyAddress?.city ? `· ${vendor.companyAddress.city}` : ''}
                                  </Typography>
                                </Box>
                              </Tooltip>
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              <Chip label={d.alloyType || '—'} size="small" sx={{ fontSize: '0.7rem', fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0', height: 22 }} />
                            </td>
                          </>
                        )}

                        {/* Split columns for the nested items */}
                        <td style={{
                          padding: '10px 14px',
                          borderBottom: mi === items.length - 1 ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                          borderRight: '1px solid #e2e8f0',
                          verticalAlign: 'middle'
                        }}>
                          <Tooltip
                            arrow
                            placement="right"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  bgcolor: '#ffffff',
                                  color: '#1e293b',
                                  boxShadow: '0 10px 30px -5px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
                                  p: 0,
                                  borderRadius: 1.5,
                                  border: '1px solid #e2e8f0',
                                }
                              },
                              arrow: { sx: { color: '#ffffff', '&::before': { border: '1px solid #e2e8f0' } } }
                            }}
                            title={
                              <HeatHoverPopup
                                heatNo={item.heatNo}
                                productionEntries={productionEntries}
                                costEntries={costEntries}
                              />
                            }
                          >
                            <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F3D5E', cursor: 'default', textDecoration: 'underline', textDecorationStyle: 'dotted' }}>
                              {item.heatNo}
                            </Typography>
                          </Tooltip>
                        </td>
                        <td style={{
                          padding: '10px 14px',
                          textAlign: 'right',
                          fontFamily: 'monospace',
                          color: '#475569',
                          fontWeight: 600,
                          borderBottom: mi === items.length - 1 ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                          borderRight: '1px solid #e2e8f0',
                          verticalAlign: 'middle'
                        }}>
                          {fmtNum(item.availableWeightKg)}
                        </td>
                        <td style={{
                          padding: '10px 14px',
                          textAlign: 'right',
                          fontFamily: 'monospace',
                          color: '#dc2626',
                          fontWeight: 700,
                          borderBottom: mi === items.length - 1 ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                          borderRight: '1px solid #e2e8f0',
                          verticalAlign: 'middle'
                        }}>
                          {fmtNum(item.dispatchWeightKg)}
                        </td>
                        <td style={{
                          padding: '10px 14px',
                          textAlign: 'right',
                          fontFamily: 'monospace',
                          color: '#475569',
                          fontWeight: 600,
                          borderBottom: mi === items.length - 1 ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                          borderRight: '1px solid #e2e8f0',
                          verticalAlign: 'middle'
                        }}>
                          {item.availablePieces}
                        </td>
                        <td style={{
                          padding: '10px 14px',
                          textAlign: 'right',
                          fontFamily: 'monospace',
                          color: '#dc2626',
                          fontWeight: 700,
                          borderBottom: mi === items.length - 1 ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                          borderRight: '1px solid #e2e8f0',
                          verticalAlign: 'middle'
                        }}>
                          {item.dispatchPieces}
                        </td>

                        {isFirst && (
                          <>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#0f172a', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle', fontFamily: 'monospace' }}>
                              {fmtNum(d.totalDispatchWeightKg)} kg
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#0f172a', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle', fontFamily: 'monospace' }}>
                              {d.totalDispatchPieces}
                            </td>
                            <td rowSpan={items.length} style={{ padding: '10px 14px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0', verticalAlign: 'middle' }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                                <Car size={12} color="#64748b" />
                                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b' }}>{d.vehicleNumber || '—'}</Typography>
                              </Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <User size={12} color="#94a3b8" />
                                <Typography sx={{ fontSize: '0.72rem', color: '#64748b' }}>{d.driverName || '—'}</Typography>
                              </Box>
                              {d.remarks && (
                                <Tooltip title={d.remarks} arrow>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25, cursor: 'default' }}>
                                    <FileText size={11} color="#94a3b8" />
                                    <Typography sx={{ fontSize: '0.68rem', color: '#94a3b8', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {d.remarks}
                                    </Typography>
                                  </Box>
                                </Tooltip>
                              )}
                            </td>
                            {!readOnly && (
                              <td rowSpan={items.length} style={{ padding: '10px 14px', textAlign: 'center', borderBottom: '1px solid #e2e8f0', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                <div className="inline-flex items-center gap-1.5">
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => openEdit(d)}
                                      className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(d)}
                                      className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  )}
                                  {!canEdit && !canDelete && (
                                    <span className="text-[11px] text-slate-400">Locked</span>
                                  )}
                                </div>
                              </td>
                            )}
                          </>
                        )}
                      </tr>
                    );
                  });
                })}
              </tbody>
              {!loading && filtered.length > 0 && (
                <tfoot>
                  <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', bottom: 0, zIndex: 10 }}>
                    <td colSpan={5} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#475569', borderTop: '2px solid #cbd5e1', borderRight: '1px solid #e2e8f0' }}>Total</td>
                    <td colSpan={5} style={{ padding: '10px 14px', borderTop: '2px solid #cbd5e1', borderRight: '1px solid #e2e8f0' }}></td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace', borderTop: '2px solid #cbd5e1', borderRight: '1px solid #e2e8f0' }}>{totals.totalWeight.toFixed(1)} kg</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace', borderTop: '2px solid #cbd5e1', borderRight: '1px solid #e2e8f0' }}>{totals.totalPieces}</td>
                    <td colSpan={2} style={{ padding: '10px 14px', borderTop: '2px solid #cbd5e1' }}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </Box>

        )}

        {/* Pagination */}
        {!loading && filtered.length > pageSize && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.5, borderTop: '1px solid #f1f5f9' }}>
            <Typography sx={{ fontSize: '0.75rem', color: '#64748b' }}>
              Page {page} of {totalPages} · {filtered.length} records
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <IconButton size="small" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft size={16} />
              </IconButton>
              <IconButton size="small" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                <ChevronRight size={16} />
              </IconButton>
            </Box>
          </Box>
        )}
      </Card>

      {/* Dispatch Dialog */}
      <DispatchDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditTarget(null); }}
        onSave={handleSave}
        initial={editTarget}
        finishedGoods={finishedGoods}
        customers={customers}
        saving={saving}
      />

      {/* Delete Dialog */}
      <DeleteConfirmDialog
        open={!!deleteTarget}
        dispatchNumber={deleteTarget?.dispatchNumber ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        deleting={deleting}
      />
    </Box>
  );
}
