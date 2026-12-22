import { useState, useEffect, useMemo } from 'react';
import {
  Box, Typography, Card, CardContent, Button, IconButton,
  Tooltip, CircularProgress, Dialog, DialogTitle, DialogContent,
  DialogActions, Skeleton, Select, MenuItem, FormControl,
  InputLabel, TextField, Chip, LinearProgress, useTheme, useMediaQuery,
} from '@mui/material';
import {
  Package, Search, ChevronLeft, ChevronRight,
  ArrowUpDown, X, Layers, Truck, IndianRupee,
  CheckCircle2, Archive, ChevronDown,
  BarChart3, TableIcon, Maximize2, Minimize2,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../../../context/AuthContext';

import {
  fetchFinishedGoods,
  updateFinishedGood,
  approveFinishedGood,
  fetchDrassEntries,
  addDrassEntry,
  updateDrassEntry,
  deleteDrassEntry,
  approveDrassEntry,
} from '../services/finishedGoods.service';
import type {
  FinishedGoodEntry,
  FinishedGoodStatus,
  FinishedGoodEditFormData,
  FinishedGoodsGroup,
  DrassEntry,
  DrassFormData,
  DrassStatus,
} from '../types/finishedGoods.types';
import { fetchProductionLedger } from '../../productionLedger/services/productionLedger.service';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';
import { fetchCostLedger } from '../../costLedger/services/costLedger.service';
import type { CostLedgerEntry } from '../../costLedger/types/costLedger.types';
import { fetchQualityControlEntries } from '../../qualityControl/services/qualityControl.service';
import type { QualityControlEntry } from '../../qualityControl/types/qualityControl.types';


// ─── Constants & Colors ───────────────────────────────────────────────────────
const THEME_BLUE = '#0B0F17';

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmtDate = (ts: Timestamp | undefined | null) => {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fmtMoney = (val: number | undefined | null) => {
  if (val === undefined || val === null || val === 0) return '—';
  return '₹' + val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const fmtKg = (val: number | undefined | null) => {
  if (val === undefined || val === null) return '—';
  return val.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' kg';
};

// ─── Status Config ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<FinishedGoodStatus, { color: string; bg: string; border: string; icon: React.ReactNode }> = {
  'Available':           { color: '#15803d', bg: '#ecfdf5', border: '#bbf7d0', icon: <CheckCircle2 size={10} /> },
  'Partially Dispatched': { color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: <Truck size={10} /> },
  'Fully Dispatched':     { color: '#475569', bg: '#f1f5f9', border: '#cbd5e1', icon: <Archive size={10} /> },
};

const StatusBadge = ({ status }: { status: FinishedGoodStatus }) => {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG['Available'];
  return (
    <span
      className="inline-flex items-center gap-1 font-bold text-[10px] px-2 py-0.5 rounded-full border"
      style={{ color: cfg.color, background: cfg.bg, borderColor: cfg.border }}
    >
      {cfg.icon} {status}
    </span>
  );
};

// ─── Heat Hover Details (Structured details on hover) ──────────────────────────
interface HeatHoverDetailsProps {
  heatNo: string;
  productionEntries: ProductionLedgerEntry[];
  costEntries: CostLedgerEntry[];
}

const HeatHoverDetails = ({ heatNo, productionEntries, costEntries }: HeatHoverDetailsProps) => {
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

  // Formatting date
  const dateStr = prod.date
    ? prod.date.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  // Materials list
  // The cost entry will have rates and amounts.
  // We can merge materials from production (which has weights) and cost (which has rates and amounts).
  // Actually, cost.materials already contains the full list of weights, rates, and amounts.
  // Let's use cost.materials if available, otherwise fallback to prod.materials.
  const materials = cost?.materials || prod.materials || [];

  const totalProductionCost = cost
    ? (cost.totalProductionCost ?? (cost.totalProductionCostPerKg ?? cost.productionCostPerKg ?? 0) * (cost.goodIngotsKg ?? 0))
    : 0;

  const shiftStr = prod.shiftStartTime 
    ? `${prod.shiftStartTime} ${prod.shiftStartPeriod ?? ''} – ${prod.shiftEndTime ?? ''} ${prod.shiftEndPeriod ?? ''}`
    : '—';
  const piecesVal = prod.totalPieces ?? prod.noOfPieces ?? 0;

  return (
    <Box sx={{ p: 1.5, minWidth: 280, maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Header */}
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: '0.85rem' }}>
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

      {/* Info Rows */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        {[
          { label: 'Furnace No', value: prod.furnaceNo },
          { label: 'Operator',   value: prod.operatorName },
          { label: 'Shift',      value: shiftStr },
          { label: 'Pieces',     value: piecesVal > 0 ? `${piecesVal} pcs` : '—' },
        ].map(({ label, value }) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>{label}</Typography>
            <Typography sx={{ fontSize: '0.7rem', color: '#1e293b', fontWeight: 700 }}>{value || '—'}</Typography>
          </Box>
        ))}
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
                if (qty === 0) return null; // Only show materials that were actually used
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

// ─── Production Hover Details ─────────────────────────────────────────────────
interface ProductionHoverDetailsProps {
  prod: ProductionLedgerEntry;
}

const ProductionHoverDetails = ({ prod }: ProductionHoverDetailsProps) => {
  const shiftStr = prod.shiftStartTime 
    ? `${prod.shiftStartTime} ${prod.shiftStartPeriod ?? ''} – ${prod.shiftEndTime ?? ''} ${prod.shiftEndPeriod ?? ''}`
    : '—';
  const piecesVal = prod.totalPieces ?? prod.noOfPieces ?? 0;

  return (
    <Box sx={{ p: 1.5, minWidth: 280, maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Header */}
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: '0.85rem' }}>
          HEAT <span style={{ color: '#1565C0' }}>#{prod.heatNo}</span>
        </Typography>
        <Typography sx={{ fontSize: '0.7rem', color: '#64748b', mt: 0.25, fontWeight: 500 }}>
          Production Ledger Details
        </Typography>
      </Box>

      {/* Info rows */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
        {[
          { label: 'Date',            value: fmtDate(prod.date) },
          { label: 'Alloy Type',      value: prod.alloyType },
          { label: 'Furnace No',      value: prod.furnaceNo },
          { label: 'Operator',        value: prod.operatorName },
          { label: 'Shift',           value: shiftStr },
          { label: 'Total Input',     value: fmtKg(prod.totalInput) },
          { label: 'Good Ingots',     value: fmtKg(prod.goodIngots) },
          { label: 'Pieces Produced', value: piecesVal > 0 ? `${piecesVal} pcs` : '—' },
          { label: 'Efficiency',      value: prod.efficiencyPercentage !== undefined ? `${prod.efficiencyPercentage.toFixed(2)}%` : '—' },
        ].map(({ label, value }) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500, whiteSpace: 'nowrap' }}>{label}</Typography>
            <Typography sx={{ fontSize: '0.72rem', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>{value || '—'}</Typography>
          </Box>
        ))}
      </Box>

      {/* Materials breakdown */}
      {(() => {
        const activeMaterials = prod.materials?.filter((m) => (m.weightKg ?? 0) > 0) || [];
        if (activeMaterials.length === 0) return null;
        return (
          <Box sx={{ borderTop: '1px solid #e2e8f0', pt: 1 }}>
            <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.75 }}>
              Material Consumption
            </Typography>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.7rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                  <th style={{ paddingBottom: 4, fontWeight: 700, color: '#64748b' }}>Material</th>
                  <th style={{ paddingBottom: 4, textAlign: 'right', fontWeight: 700, color: '#64748b' }}>Weight</th>
                </tr>
              </thead>
              <tbody>
                {activeMaterials.map((m, idx) => (
                  <tr key={m.materialId || idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ paddingTop: 3, paddingBottom: 3, fontWeight: 600, color: '#334155' }}>
                      {m.materialCode || m.materialName}
                    </td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, textAlign: 'right', fontFamily: 'monospace', color: '#475569' }}>
                      {fmtKg(m.weightKg)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
        );
      })()}
    </Box>
  );
};

// ─── Cost Hover Details ───────────────────────────────────────────────────────
interface CostHoverDetailsProps {
  cost: CostLedgerEntry;
}

const CostHoverDetails = ({ cost }: CostHoverDetailsProps) => {
  return (
    <Box sx={{ p: 1.5, minWidth: 280, maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Header */}
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1e293b', fontSize: '0.85rem' }}>
          HEAT <span style={{ color: '#1565C0' }}>#{cost.heatNo}</span>
        </Typography>
        <Typography sx={{ fontSize: '0.7rem', color: '#64748b', mt: 0.25, fontWeight: 500 }}>
          Cost Ledger Details
        </Typography>
      </Box>

      {/* Info rows */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
        {[
          { label: 'Date',                value: fmtDate(cost.date) },
          { label: 'Alloy Type',          value: cost.alloyType },
          { label: 'Total Input',         value: fmtKg(cost.totalInputKg) },
          { label: 'Good Ingots',         value: fmtKg(cost.goodIngotsKg) },
          { label: 'Total Material Cost', value: fmtMoney(cost.totalMaterialCost) },
          { label: 'Material Cost / Kg',  value: cost.materialCostPerKg ? `${fmtMoney(cost.materialCostPerKg)}/kg` : '—' },
          { label: 'Labor Cost / Kg',     value: cost.laborCostPerKg ? `${fmtMoney(cost.laborCostPerKg)}/kg` : '—' },
          { label: 'Total Prod. Cost',    value: fmtMoney(cost.totalProductionCost) },
          { label: 'Prod. Cost / Kg',     value: cost.totalProductionCostPerKg ? `${fmtMoney(cost.totalProductionCostPerKg)}/kg` : (cost.productionCostPerKg ? `${fmtMoney(cost.productionCostPerKg)}/kg` : '—') },
          { label: 'Margin',              value: cost.marginPercentage !== undefined ? `${cost.marginPercentage}%` : (cost.sellingMarginPercentage !== undefined ? `${cost.sellingMarginPercentage}%` : '—') },
          { label: 'Selling Price / Kg',  value: cost.sellingPricePerKg ? `${fmtMoney(cost.sellingPricePerKg)}/kg` : '—' },
        ].map(({ label, value }) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500, whiteSpace: 'nowrap' }}>{label}</Typography>
            <Typography sx={{ fontSize: '0.72rem', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>{value || '—'}</Typography>
          </Box>
        ))}
      </Box>

      {/* Materials breakdown */}
      {cost.materials && cost.materials.length > 0 && (
        <Box sx={{ borderTop: '1px solid #e2e8f0', pt: 1 }}>
          <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.75 }}>
            Cost Breakdown
          </Typography>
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
              {cost.materials.map((m, idx) => {
                const qty = m.weightKg ?? 0;
                const rate = m.ratePerKg ?? (m as any).rate ?? 0;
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
        </Box>
      )}
    </Box>
  );
};

// ─── QC Hover Details (Rich popup matching mobile QC report design) ───────────
interface QCHoverDetailsProps {
  qcEntry: import('../../qualityControl/types/qualityControl.types').QualityControlEntry;
}

const QCHoverDetails = ({ qcEntry }: QCHoverDetailsProps) => {
  const fmtTs = (ts: any) => {
    if (!ts) return '—';
    try { return ts.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch { return '—'; }
  };

  const shiftStr = `${qcEntry.shiftStartTime} ${qcEntry.shiftStartPeriod} – ${qcEntry.shiftEndTime} ${qcEntry.shiftEndPeriod}`;
  const isPass = qcEntry.overallStatus === 'PASS';

  return (
    <Box sx={{ p: 1.5, minWidth: 300, maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 1.5 }}>

      {/* ── Header ── */}
      <Box sx={{ borderBottom: '1px solid #e2e8f0', pb: 1 }}>
        <Typography sx={{ fontWeight: 800, fontSize: '0.88rem', color: '#1e293b' }}>
          HEAT <span style={{ color: '#1565C0' }}>#{qcEntry.heatNo}</span>
        </Typography>
        <Typography sx={{ fontSize: '0.7rem', color: '#64748b', mt: 0.25, fontWeight: 500 }}>
          Quality Control Report
        </Typography>
      </Box>

      {/* ── Info rows ── */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
        {[
          { label: 'Date',           value: fmtTs(qcEntry.date) },
          { label: 'Alloy Type',     value: qcEntry.alloyType },
          { label: 'Furnace',        value: qcEntry.furnaceNo },
          { label: 'Shift',          value: shiftStr },
          { label: 'Operator',       value: qcEntry.operatorName },
          { label: 'Supervisor',     value: qcEntry.supervisorName },
        ].map(({ label, value }) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500, whiteSpace: 'nowrap' }}>{label}</Typography>
            <Typography sx={{ fontSize: '0.72rem', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>{value || '—'}</Typography>
          </Box>
        ))}

        {/* Overall status row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>Overall Status</Typography>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 3,
            fontSize: '0.68rem', fontWeight: 800, paddingInline: 8, paddingBlock: 2,
            borderRadius: 3, lineHeight: 1.6,
            background: isPass ? '#dcfce7' : '#fee2e2',
            color: isPass ? '#15803d' : '#dc2626',
            border: `1px solid ${isPass ? '#86efac' : '#fca5a5'}`,
          }}>
            {isPass ? '✓' : '✗'} {qcEntry.overallStatus}
          </span>
        </Box>

        {/* Verification row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>Verification</Typography>
          <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: qcEntry.verified ? '#15803d' : '#64748b' }}>
            {qcEntry.verified ? 'Verified' : 'Not Verified'}
          </Typography>
        </Box>

        {qcEntry.verifiedBy && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>Verified By</Typography>
            <Typography sx={{ fontSize: '0.72rem', color: '#1e293b', fontWeight: 700 }}>{qcEntry.verifiedBy}</Typography>
          </Box>
        )}

        {qcEntry.verificationRemarks && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>Remarks</Typography>
            <Typography sx={{ fontSize: '0.7rem', color: '#475569', fontWeight: 600, textAlign: 'right', maxWidth: 200 }}>{qcEntry.verificationRemarks}</Typography>
          </Box>
        )}
      </Box>

      {/* ── Chemical Composition ── */}
      {qcEntry.elements && qcEntry.elements.length > 0 && (
        <Box sx={{ borderTop: '1px solid #e2e8f0', pt: 1 }}>
          <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.75 }}>
            Chemical Composition
          </Typography>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.7rem' }}>
            <tbody>
              {qcEntry.elements.map((el, i) => {
                const elPass = el.status === 'PASS';
                return (
                  <tr key={el.element + i} style={{ borderBottom: i < qcEntry.elements.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                    <td style={{ paddingTop: 3, paddingBottom: 3, fontWeight: 700, color: '#334155', width: 36 }}>
                      {el.element}
                    </td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, textAlign: 'right', fontFamily: 'monospace', color: '#475569' }}>
                      {el.observedValue.toFixed(2)}{el.unit} ({el.minValue}–{el.maxValue})
                    </td>
                    <td style={{ paddingTop: 3, paddingBottom: 3, paddingLeft: 6, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <span style={{
                        fontSize: '0.64rem', fontWeight: 800,
                        color: elPass ? '#15803d' : '#dc2626',
                      }}>
                        → {el.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Box>
      )}
    </Box>
  );
};

// ─── Alloy Color Bubble (Unified Blue tone) ─────────────────────────────────
const AlloybBubble = ({ name }: { name: string; color?: string }) => {
  return (
    <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-bold tracking-wide bg-slate-100 text-slate-900 border border-slate-200">
      {name}
    </span>
  );
};

// ─── KPI Card (Minimal No-Icon Style) ─────────────────────────────────────────
interface KpiCardProps {
  icon?: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  loading?: boolean;
}

const KpiCard = ({ label, value, sub, loading }: KpiCardProps) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] h-full">
    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
    {loading ? (
      <Skeleton width={80} height={32} className="mt-1" />
    ) : (
      <p className="text-2xl font-bold text-slate-900 mt-1 leading-tight">{value}</p>
    )}
    {sub && !loading && (
      <p className="text-xs text-slate-400 mt-1">{sub}</p>
    )}
  </div>
);

// ─── Edit Dialog ──────────────────────────────────────────────────────────────
interface EditDialogProps {
  open: boolean;
  entry: FinishedGoodEntry | null;
  onClose: () => void;
  onSave: (form: FinishedGoodEditFormData) => Promise<void>;
}

const STATUS_OPTIONS: FinishedGoodStatus[] = [
  'Available', 'Partially Dispatched', 'Fully Dispatched',
];

const EditDialog = ({ open, entry, onClose, onSave }: EditDialogProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [form, setForm] = useState<FinishedGoodEditFormData>({
    estimatedSellingPrice: 0,
    dispatchedWeightKg: 0,
    dispatchedPieces: 0,
    status: 'Available',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (entry && open) {
      setForm({
        estimatedSellingPrice: entry.estimatedSellingPrice ?? 0,
        dispatchedWeightKg: entry.dispatchedWeightKg ?? 0,
        dispatchedPieces: entry.dispatchedPieces ?? 0,
        status: entry.status ?? 'Available',
      });
      setError('');
    }
  }, [entry, open]);

  const handleSave = async () => {
    if (!entry) return;
    if (form.dispatchedWeightKg < 0) { setError('Dispatched weight cannot be negative.'); return; }
    if (form.dispatchedWeightKg > entry.goodOutputKg) { setError(`Dispatched weight cannot exceed output weight (${entry.goodOutputKg} kg).`); return; }
    if (form.dispatchedPieces < 0) { setError('Dispatched pieces cannot be negative.'); return; }
    if (form.dispatchedPieces > entry.numberOfPieces) { setError(`Dispatched pieces cannot exceed produced pieces (${entry.numberOfPieces} pcs).`); return; }
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const remainingPreview = Math.max(0, (entry?.goodOutputKg ?? 0) - form.dispatchedWeightKg);
  const remainingPiecesPreview = Math.max(0, (entry?.numberOfPieces ?? 0) - form.dispatchedPieces);

  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="sm" 
      fullWidth
      fullScreen={isMobile}
      slotProps={{ paper: { className: isMobile ? 'text-slate-800 m-0 w-full h-full' : 'rounded-2xl text-slate-800' } }}
    >
      <DialogTitle className="flex items-center justify-between border-b border-slate-200 py-4 px-6 bg-white">
        <div>
          <Typography className="font-bold text-base leading-tight text-slate-900">Edit Finished Good</Typography>
          <Typography className="text-xs text-slate-500 font-normal mt-0.5">
            Heat: <strong>{entry?.heatNo}</strong> · {entry?.alloyType}
          </Typography>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          sx={{ color: '#64748B', border: '1px solid #E2E8F0', width: 32, height: 32, borderRadius: '10px' }}
        >
          <X size={16} />
        </IconButton>
      </DialogTitle>

      <DialogContent className="py-5 px-6 space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">{error}</div>
        )}

        {/* Read-only summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
          <div>
            <p className="text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Good Output / Remaining</p>
            <p className="font-bold text-slate-700">{fmtKg(entry?.goodOutputKg)} / <span className="text-blue-700">{fmtKg(remainingPreview)}</span></p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase tracking-wider mb-0.5">Pieces Produced / Remaining</p>
            <p className="font-bold text-slate-700">{(entry?.numberOfPieces ?? 0).toLocaleString()} / <span className="text-blue-700">{(remainingPiecesPreview).toLocaleString()}</span></p>
          </div>
        </div>

        <TextField
          label="Estimated Selling Price (₹/kg)"
          type="number"
          fullWidth
          size="small"
          value={form.estimatedSellingPrice || ''}
          onChange={(e) => setForm((p) => ({ ...p, estimatedSellingPrice: parseFloat(e.target.value) || 0 }))}
          slotProps={{ input: { startAdornment: <span className="text-xs text-slate-400 mr-1 font-semibold">₹</span>, endAdornment: <span className="text-xs text-slate-400 font-semibold">/kg</span> } }}
        />

        <TextField
          label="Dispatched Weight (kg)"
          type="number"
          fullWidth
          size="small"
          value={form.dispatchedWeightKg || ''}
          onChange={(e) => setForm((p) => ({ ...p, dispatchedWeightKg: parseFloat(e.target.value) || 0 }))}
          slotProps={{ input: { endAdornment: <span className="text-xs text-slate-400 font-semibold">kg</span> } }}
          helperText={`Max: ${entry?.goodOutputKg ?? 0} kg`}
        />

        <TextField
          label="Dispatched Pieces"
          type="number"
          fullWidth
          size="small"
          value={form.dispatchedPieces || ''}
          onChange={(e) => setForm((p) => ({ ...p, dispatchedPieces: parseInt(e.target.value, 10) || 0 }))}
          slotProps={{ input: { endAdornment: <span className="text-xs text-slate-400 font-semibold">pcs</span> } }}
          helperText={`Max: ${entry?.numberOfPieces ?? 0} pcs`}
        />

        <FormControl fullWidth size="small">
          <InputLabel>Status</InputLabel>
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as FinishedGoodStatus }))}
          >
            {STATUS_OPTIONS.map((s) => (
              <MenuItem key={s} value={s}>{s}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </DialogContent>

      <DialogActions className="border-t border-slate-100 py-3 px-6 gap-2 bg-slate-50/50">
        <Button onClick={onClose} variant="outlined" disabled={saving} className="text-slate-600 border-slate-300 rounded-lg px-4">
          Cancel
        </Button>
        <Button onClick={handleSave} variant="contained" disabled={saving} sx={{ backgroundColor: '#0B0F17', '&:hover': { backgroundColor: '#1E293B' } }} className="text-white rounded-lg px-6 font-semibold">
          {saving ? <CircularProgress size={16} className="text-white" /> : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── Alloy Overview Card (Redesigned as requested) ──────────────────────────
interface AlloyCardProps {
  group: FinishedGoodsGroup;
  onClick: () => void;
}

const AlloyOverviewCard = ({ group, onClick }: AlloyCardProps) => {
  const activeHeats = group.entries.filter(
    (e) => e.status === 'Available' || e.status === 'Partially Dispatched'
  ).length;

  const totalValue = group.entries.reduce(
    (s, e) => s + (e.remainingWeightKg ?? 0) * (e.estimatedSellingPrice ?? 0),
    0
  );

  const dispatchPct = group.totalGoodOutputKg > 0
    ? Math.min(100, (group.totalDispatchedKg / group.totalGoodOutputKg) * 100)
    : 0;

  const formattedValue = totalValue > 0
    ? '₹' + (totalValue / 1000).toFixed(1) + 'K'
    : '—';

  return (
    <Card
      onClick={onClick}
      sx={{
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          boxShadow: '0 8px 20px rgba(15, 23, 42, 0.06)',
          transform: 'translateY(-2px)',
          borderColor: '#94a3b8',
        },
        overflow: 'hidden',
      }}
    >
      <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
        {/* Header: alloy bubble + heats active */}
        <div className="flex justify-between items-start mb-5">
          <AlloybBubble name={group.alloyType} />
          <div className="text-right">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Heats (Active)</p>
            <p className="text-3xl font-black text-slate-900 leading-none">{activeHeats}</p>
          </div>
        </div>

        {/* Dynamic two-column rows */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="bg-slate-50 rounded-2xl p-3.5">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total Finished Goods</p>
            <p className="text-base font-black text-slate-800">{fmtKg(group.totalGoodOutputKg)}</p>
          </div>
          <div className="bg-slate-50 rounded-2xl p-3.5">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1">Remaining Stock</p>
            <p className="text-base font-black text-emerald-700">{fmtKg(group.totalRemainingKg)}</p>
          </div>
        </div>

        {/* Total Inventory value */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-4">
          <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-1">Total Inventory Value</p>
          <p className="text-xl font-black text-slate-900">{formattedValue}</p>
        </div>

        {/* Dispatch progress */}
        <div className="mb-4">
          <div className="flex justify-between text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">
            <span>Dispatch Progress</span>
            <span>{dispatchPct.toFixed(1)}%</span>
          </div>
          <LinearProgress
            variant="determinate"
            value={dispatchPct}
            sx={{
              height: 6, borderRadius: 3,
              bgcolor: '#f1f5f9',
              '& .MuiLinearProgress-bar': { bgcolor: THEME_BLUE, borderRadius: 3 },
            }}
          />
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-4">
          <span className="text-xs text-slate-400 font-semibold">{group.entries.length} total heats</span>
          <span className="text-xs font-bold text-slate-900 flex items-center gap-0.5">
            View Details <ChevronDown size={12} />
          </span>
        </div>
      </CardContent>
    </Card>
  );
};

// ─── Alloy Detail Table (Redesigned with Pieces and Efficiency %) ────────────
interface AlloyDetailProps {
  group: FinishedGoodsGroup;
  isAdmin: boolean;
  onEdit: (entry: FinishedGoodEntry) => void;
  onBack: () => void;
  productionEntries: ProductionLedgerEntry[];
  costEntries: CostLedgerEntry[];
}

const AlloyDetailView = ({ group, isAdmin, onEdit, onBack, productionEntries, costEntries }: AlloyDetailProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const bodyCell = 'px-3 py-2 border-b border-slate-50 text-xs text-slate-700 whitespace-nowrap';

  const [sortKey, setSortKey] = useState<string>('productionDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [tableMaximized, setTableMaximized] = useState(false);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedEntries = useMemo(() => {
    const arr = [...group.entries];
    arr.sort((a, b) => {
      let av: any = (a as any)[sortKey];
      let bv: any = (b as any)[sortKey];
      if (sortKey === 'productionDate') {
        av = a.productionDate instanceof Timestamp ? a.productionDate.seconds : 0;
        bv = b.productionDate instanceof Timestamp ? b.productionDate.seconds : 0;
      } else if (sortKey === 'totalProdCost') {
        av = (a.productionCostPerKg ?? 0) * (a.goodOutputKg ?? 0);
        bv = (b.productionCostPerKg ?? 0) * (b.goodOutputKg ?? 0);
      }
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [group.entries, sortKey, sortDir]);

  const totalProdCost = group.entries.reduce(
    (s, e) => s + ((e.productionCostPerKg ?? 0) * (e.goodOutputKg ?? 0)), 0
  );

  const totalPieces = group.entries.reduce(
    (s, e) => s + (e.numberOfPieces ?? 0), 0
  );

  const SortTh = ({ label, colKey, align = 'left' }: { label: string; colKey: string; align?: 'left' | 'right' }) => (
    <th
      onClick={() => handleSort(colKey)}
      className={`px-3 py-2 border-b border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors select-none text-[10px] text-slate-600 font-bold uppercase tracking-wider ${align === 'right' ? 'text-right' : 'text-left'}`}
    >
      <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
        {label} <ArrowUpDown size={10} style={{ color: sortKey === colKey ? THEME_BLUE : '#94a3b8', opacity: sortKey === colKey ? 1 : 0.4 }} />
      </div>
    </th>
  );

  return (
    <div>
      {/* Back button + header */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors"
        >
          <ChevronLeft size={14} /> All Alloys
        </button>
        <div className="flex items-center gap-2">
          <AlloybBubble name={group.alloyType} />
          <span className="text-sm font-bold text-slate-600">
            — {group.entries.length} heats · {fmtKg(group.totalGoodOutputKg)} output
          </span>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          { label: 'Total Output', value: fmtKg(group.totalGoodOutputKg) },
          { label: 'Remaining', value: fmtKg(group.totalRemainingKg) },
          { label: 'Dispatched', value: fmtKg(group.totalDispatchedKg) },
          { label: 'Est. Value', value: fmtMoney(group.inventoryValue) },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-slate-200 rounded-2xl px-4 py-3">
            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">{stat.label}</p>
            <p className="text-lg font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {tableMaximized && (
        <div
          onClick={() => setTableMaximized(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 1290,
          }}
        />
      )}

      {/* Detail table */}
      <Card sx={{ 
        borderRadius: '16px', 
        boxShadow: 'none', 
        border: '1px solid #e2e8f0', 
        overflow: 'hidden',
        transition: 'all 0.2s ease',
        ...(tableMaximized && {
          position: 'fixed',
          top: '3vh',
          left: '3vw',
          width: '94vw',
          height: '94vh',
          zIndex: 1300,
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
        })
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', borderBottom: isDark ? '1px solid #2d3748' : '1px solid #e2e8f0', backgroundColor: isDark ? '#1a2130' : '#f8fafc' }}>
          <Typography sx={{ fontWeight: 800, fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {tableMaximized ? `Heats for ${group.alloyType} (Expanded View)` : `Heats for ${group.alloyType}`}
          </Typography>
          <Tooltip title={tableMaximized ? "Close / Minimize" : "Maximize Table"}>
            <IconButton size="small" onClick={() => setTableMaximized(!tableMaximized)} sx={{ color: 'text.secondary' }}>
              {tableMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </IconButton>
          </Tooltip>
        </div>
        <div className="overflow-x-auto" style={{ maxHeight: tableMaximized ? 'calc(90vh - 65px)' : 'none' }}>
          <table className="min-w-full text-left border-collapse fg-grid-table">
            <thead>
              <tr className="bg-slate-100">
                <th className="px-3 py-2 border-b border-slate-200 w-10 text-center text-[10px] text-slate-600 font-bold uppercase tracking-wider">S.No</th>
                <SortTh label="Heat No" colKey="heatNo" />
                <SortTh label="Date" colKey="productionDate" />
                <SortTh label="Gross (kg)" colKey="grossWeightKg" align="right" />
                <SortTh label="Output (kg)" colKey="goodOutputKg" align="right" />
                <SortTh label="Efficiency" colKey="efficiencyPercentage" align="right" />
                <SortTh label="Pieces Produced" colKey="numberOfPieces" align="right" />
                <SortTh label="Total Prod. Cost" colKey="totalProdCost" align="right" />
                <SortTh label="Selling Price/kg" colKey="estimatedSellingPrice" align="right" />
                <SortTh label="Dispatched Pcs" colKey="dispatchedPieces" align="right" />
                <SortTh label="Remaining Pcs" colKey="remainingPieces" align="right" />
                <SortTh label="Dispatched Wt (kg)" colKey="dispatchedWeightKg" align="right" />
                <SortTh label="Remaining Wt (kg)" colKey="remainingWeightKg" align="right" />
                <SortTh label="Status" colKey="status" />
                {isAdmin && <th className="px-3 py-2 border-b border-slate-200 text-center text-[10px] text-slate-600 font-bold uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {sortedEntries.map((row, idx) => {
                const isFullyDispatched = row.status === 'Fully Dispatched';
                const totalProdCostRow = (row.productionCostPerKg ?? 0) * (row.goodOutputKg ?? 0);
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors group ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                    style={{ opacity: isFullyDispatched ? 0.42 : 1 }}
                  >
                    <td className={`${bodyCell} text-center text-slate-400 font-mono font-bold`}>{idx + 1}</td>
                    <td className={`${bodyCell} font-bold text-slate-900`}>
                      <Tooltip
                        title={<HeatHoverDetails heatNo={row.heatNo} productionEntries={productionEntries} costEntries={costEntries} />}
                        placement="right"
                        slotProps={{
                          tooltip: {
                            sx: {
                              bgcolor: '#ffffff',
                              color: '#0f172a',
                              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                              border: '1px solid #e2e8f0',
                              borderRadius: 2,
                              p: 0,
                              maxWidth: 400,
                            }
                          }
                        }}
                      >
                        <span className="cursor-pointer hover:underline">{row.heatNo}</span>
                      </Tooltip>
                    </td>
                    <td className={bodyCell}>{fmtDate(row.productionDate)}</td>
                    <td className={`${bodyCell} text-right font-mono`}>{fmtKg(row.grossWeightKg)}</td>
                    <td className={`${bodyCell} text-right font-mono font-semibold text-slate-800`}>{fmtKg(row.goodOutputKg)}</td>
                    <td className={`${bodyCell} text-right font-mono font-semibold text-emerald-700`}>
                      {row.efficiencyPercentage !== undefined ? `${row.efficiencyPercentage.toFixed(2)}%` : '—'}
                    </td>
                    <td className={`${bodyCell} text-right font-mono`}>{row.numberOfPieces || 0}</td>
                    <td className={`${bodyCell} text-right font-mono text-slate-700 font-semibold`}>
                      {totalProdCostRow > 0 ? '₹' + totalProdCostRow.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '—'}
                    </td>
                    <td className={`${bodyCell} text-right font-mono text-slate-900 font-bold`}>{fmtMoney(row.estimatedSellingPrice)}</td>
                    <td className={`${bodyCell} text-right font-mono text-slate-700`}>{(row.dispatchedPieces || 0).toLocaleString()}</td>
                    <td className={`${bodyCell} text-right font-mono font-bold text-slate-800`}>{(row.remainingPieces || 0).toLocaleString()}</td>
                    <td className={`${bodyCell} text-right font-mono text-slate-700`}>{fmtKg(row.dispatchedWeightKg)}</td>
                    <td className={`${bodyCell} text-right font-mono font-bold text-slate-800`}>{fmtKg(row.remainingWeightKg)}</td>
                    <td className={bodyCell}><StatusBadge status={row.status} /></td>
                    {isAdmin && (
                      <td className={`${bodyCell} text-center`}>
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}

              {/* Totals row */}
              <tr className="border-t border-slate-200 bg-slate-50">
                <td colSpan={3} className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                  {group.alloyType} Totals
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-700">
                  {fmtKg(group.entries.reduce((s, e) => s + (e.grossWeightKg ?? 0), 0))}
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-900">
                  {fmtKg(group.totalGoodOutputKg)}
                </td>
                <td className="px-3 py-2 text-right text-xs font-semibold text-slate-500">—</td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-700">
                  {totalPieces.toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-700">
                  {'₹' + totalProdCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </td>
                <td className="px-3 py-2 text-right text-xs font-semibold text-slate-500">—</td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-700">
                  {group.entries.reduce((s, e) => s + (e.dispatchedPieces ?? 0), 0).toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-900">
                  {group.entries.reduce((s, e) => s + (e.remainingPieces ?? 0), 0).toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-700">
                  {fmtKg(group.totalDispatchedKg)}
                </td>
                <td className="px-3 py-2 text-right text-xs font-bold font-mono text-slate-900">
                  {fmtKg(group.totalRemainingKg)}
                </td>
                <td colSpan={isAdmin ? 2 : 1} />
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
interface FinishedGoodsPageProps {
  readOnly?: boolean;
}

const FinishedGoodsPage = ({ readOnly = false }: FinishedGoodsPageProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [tableMaximized, setTableMaximized] = useState(false);
  const { canEditModule } = useAuth();
  const isAdmin = !readOnly && canEditModule('finishedGoods');

  const [entries, setEntries] = useState<FinishedGoodEntry[]>([]);
  const [productionEntries, setProductionEntries] = useState<ProductionLedgerEntry[]>([]);
  const [costEntries, setCostEntries] = useState<CostLedgerEntry[]>([]);
  const [qcEntries, setQcEntries] = useState<QualityControlEntry[]>([]);
  const [drassEntries, setDrassEntries] = useState<DrassEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingHeatNo, setApprovingHeatNo] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<FinishedGoodEntry | null>(null);

  const [drassDialogOpen, setDrassDialogOpen] = useState(false);
  const [editDrassTarget, setEditDrassTarget] = useState<DrassEntry | null>(null);
  const [deleteDrassTarget, setDeleteDrassTarget] = useState<DrassEntry | null>(null);
  const [deletingDrass, setDeletingDrass] = useState(false);
  const [approvingDrassId, setApprovingDrassId] = useState<string | null>(null);

  // View mode: 'group' (card overview), 'table' (flat), or 'approval' (pending queue) or 'drass' (dross management)
  // In readOnly mode, lock to 'group' view only
  const [viewMode, setViewMode] = useState<'group' | 'table' | 'approval' | 'drass'>(readOnly ? 'group' : 'group');

  // Which alloy group is expanded in drilldown (null = overview cards)
  const [selectedAlloy, setSelectedAlloy] = useState<string | null>(null);

  // Filters
  const [searchHeat, setSearchHeat] = useState('');
  const [alloyFilter, setAlloyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<FinishedGoodStatus | ''>('');

  // Sort (table view)
  const [sortKey, setSortKey] = useState<string>('productionDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Sort (Approval Queue view)
  const [aqSortKey, setAqSortKey] = useState<string>('date');
  const [aqSortDir, setAqSortDir] = useState<'asc' | 'desc'>('desc');

  // Pagination (table view)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // ── Load data ──────────────────────────────────────────────────────────────
  const load = async () => {
    setLoading(true);
    try {
      const [data, prodData, costData, qcData, drassData] = await Promise.all([
        fetchFinishedGoods(),
        fetchProductionLedger(),
        fetchCostLedger(),
        fetchQualityControlEntries(),
        fetchDrassEntries(),
      ]);
      setEntries(data);
      setProductionEntries(prodData);
      setCostEntries(costData);
      setQcEntries(qcData);
      setDrassEntries(drassData);
    } catch (err) {
      console.error('Failed to load finished goods', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // ── Approval Handler ────────────────────────────────────────────────────────
  const handleApprove = async (prod: ProductionLedgerEntry, costEntry: CostLedgerEntry | null) => {
    setApprovingHeatNo(prod.heatNo);
    try {
      await approveFinishedGood(prod, costEntry);
      await load();
    } catch (err) {
      console.error("Failed to approve heat:", err);
      alert("Failed to approve heat: " + (err as any).message);
    } finally {
      setApprovingHeatNo(null);
    }
  };

  // ── Unapproved Heats Selector (Approval Queue) ──────────────────────────────
  const unapprovedHeats = useMemo(() => {
    // A heat is only considered "already approved" when it was explicitly approved
    // via the Approval Queue (manuallyApproved === true).  Entries that snuck into
    // finishedGoods without that flag must still appear in the queue.
    const approvedHeatNos = new Set(
      entries.filter((e) => e.manuallyApproved === true).map((e) => e.heatNo)
    );

    // Keep only production entries with positive ingots and efficiency, and not approved yet
    const unapprovedProd = productionEntries.filter((p) => {
      const isProperProd = (p.goodIngots ?? 0) > 0 && (p.efficiencyPercentage ?? 0) > 0;
      return isProperProd && !approvedHeatNos.has(p.heatNo);
    });

    return unapprovedProd.map((prod) => {
      const costEntry = costEntries.find((c) => c.heatNo === prod.heatNo) || null;
      const isCostProper = costEntry !== null && (costEntry.totalProductionCostPerKg > 0 || costEntry.productionCostPerKg > 0);

      // QC: must have a verified, supervisor-submitted PASS report
      const qcEntry = qcEntries.find((q) => q.heatNo === prod.heatNo) || null;
      const isQcProper =
        qcEntry !== null &&
        qcEntry.supervisorSubmitted === true &&
        qcEntry.verified === true &&
        qcEntry.overallStatus === 'PASS';

      return {
        prod,
        costEntry,
        qcEntry,
        isProductionProper: true,
        isCostProper,
        isQcProper,
      };
    });
  }, [entries, productionEntries, costEntries, qcEntries]);

  const handleAqSort = (key: string) => {
    if (aqSortKey === key) {
      setAqSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setAqSortKey(key);
      setAqSortDir('asc');
    }
  };

  const filteredUnapprovedHeats = useMemo(() => {
    return unapprovedHeats.filter((item) => {
      if (searchHeat && !item.prod.heatNo?.toLowerCase().includes(searchHeat.toLowerCase())) return false;
      if (alloyFilter && item.prod.alloyType !== alloyFilter) return false;
      return true;
    });
  }, [unapprovedHeats, searchHeat, alloyFilter]);

  const sortedUnapprovedHeats = useMemo(() => {
    const arr = [...filteredUnapprovedHeats];
    arr.sort((a, b) => {
      let av: any;
      let bv: any;
      if (aqSortKey === 'heatNo') {
        av = a.prod.heatNo;
        bv = b.prod.heatNo;
      } else if (aqSortKey === 'date') {
        av = a.prod.date instanceof Timestamp ? a.prod.date.seconds : 0;
        bv = b.prod.date instanceof Timestamp ? b.prod.date.seconds : 0;
      } else if (aqSortKey === 'alloyType') {
        av = a.prod.alloyType;
        bv = b.prod.alloyType;
      } else if (aqSortKey === 'totalInput') {
        av = a.prod.totalInput ?? 0;
        bv = b.prod.totalInput ?? 0;
      } else if (aqSortKey === 'goodIngots') {
        av = a.prod.goodIngots ?? 0;
        bv = b.prod.goodIngots ?? 0;
      } else if (aqSortKey === 'efficiencyPercentage') {
        av = a.prod.efficiencyPercentage ?? 0;
        bv = b.prod.efficiencyPercentage ?? 0;
      } else if (aqSortKey === 'isProductionProper') {
        av = a.isProductionProper ? 1 : 0;
        bv = b.isProductionProper ? 1 : 0;
      } else if (aqSortKey === 'isCostProper') {
        av = a.isCostProper ? 1 : 0;
        bv = b.isCostProper ? 1 : 0;
      } else if (aqSortKey === 'isQcProper') {
        av = a.isQcProper ? 1 : 0;
        bv = b.isQcProper ? 1 : 0;
      }
      
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      if (av < bv) return aqSortDir === 'asc' ? -1 : 1;
      if (av > bv) return aqSortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filteredUnapprovedHeats, aqSortKey, aqSortDir]);

  // ── Approved Entries (Only explicitly approved via queue, with both prod and cost ledger) ───
  const approvedEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.manuallyApproved !== true) return false;
      const hasProd = productionEntries.some((p) => p.heatNo === e.heatNo);
      const hasCost = costEntries.some((c) => c.heatNo === e.heatNo && (c.totalProductionCostPerKg > 0 || c.productionCostPerKg > 0));
      return hasProd && hasCost;
    });
  }, [entries, productionEntries, costEntries]);

  // ── Unique filter values ──────────────────────────────────────────────────
  const uniqueAlloys = useMemo(() => {
    const approvedAlloys = approvedEntries.map((e) => e.alloyType);
    const unapprovedAlloys = unapprovedHeats.map((h) => h.prod.alloyType);
    return Array.from(new Set([...approvedAlloys, ...unapprovedAlloys].filter(Boolean))).sort();
  }, [approvedEntries, unapprovedHeats]);

  // ── Analytics / KPIs ──────────────────────────────────────────────────────
  const analytics = useMemo(() => {
    const totalAvailable = approvedEntries.reduce((s, e) => s + (e.remainingWeightKg ?? 0), 0);
    const totalDispatched = approvedEntries.reduce((s, e) => s + (e.dispatchedWeightKg ?? 0), 0);
    const inventoryValue = approvedEntries.reduce(
      (s, e) => s + (e.remainingWeightKg ?? 0) * (e.estimatedSellingPrice ?? 0),
      0,
    );
    const totalOutput = approvedEntries.reduce((s, e) => s + (e.goodOutputKg ?? 0), 0);
    return { totalAvailable, totalDispatched, inventoryValue, totalOutput };
  }, [approvedEntries]);

  // ── Filter & Sort ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return approvedEntries.filter((e) => {
      if (searchHeat && !e.heatNo?.toLowerCase().includes(searchHeat.toLowerCase())) return false;
      if (alloyFilter && e.alloyType !== alloyFilter) return false;
      if (statusFilter && e.status !== statusFilter) return false;
      return true;
    });
  }, [approvedEntries, searchHeat, alloyFilter, statusFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let av: any = (a as any)[sortKey];
      let bv: any = (b as any)[sortKey];
      if (sortKey === 'productionDate') {
        av = a.productionDate instanceof Timestamp ? a.productionDate.seconds : 0;
        bv = b.productionDate instanceof Timestamp ? b.productionDate.seconds : 0;
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  // ── Grouping ──────────────────────────────────────────────────────────────
  const groups: FinishedGoodsGroup[] = useMemo(() => {
    const map = new Map<string, FinishedGoodEntry[]>();
    sorted.forEach((e) => {
      const key = e.alloyType || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    });
    return Array.from(map.entries()).map(([alloyType, grpEntries]) => ({
      alloyType,
      entries: grpEntries,
      totalGoodOutputKg: grpEntries.reduce((s, e) => s + (e.goodOutputKg ?? 0), 0),
      totalAvailableKg: grpEntries.reduce((s, e) => s + (e.availableWeightKg ?? 0), 0),
      totalDispatchedKg: grpEntries.reduce((s, e) => s + (e.dispatchedWeightKg ?? 0), 0),
      totalRemainingKg: grpEntries.reduce((s, e) => s + (e.remainingWeightKg ?? 0), 0),
      inventoryValue: grpEntries.reduce((s, e) => s + (e.remainingWeightKg ?? 0) * (e.estimatedSellingPrice ?? 0), 0),
    }));
  }, [sorted]);

  // Selected group for drilldown
  const selectedGroup = useMemo(
    () => groups.find((g) => g.alloyType === selectedAlloy) ?? null,
    [groups, selectedAlloy]
  );

  // ── Pagination (flat view) ─────────────────────────────────────────────────
  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const paginated = useMemo(
    () => sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sorted, currentPage, pageSize],
  );

  useEffect(() => { setCurrentPage(1); }, [searchHeat, alloyFilter, statusFilter, pageSize]);

  const requestSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  // ── Edit save ──────────────────────────────────────────────────────────────
  const handleSaveEdit = async (form: FinishedGoodEditFormData) => {
    if (!editTarget) return;
    await updateFinishedGood(editTarget.id, form, editTarget.goodOutputKg, editTarget.numberOfPieces);
    await load();
  };

  // ── Dross Handlers ─────────────────────────────────────────────────────────
  const handleSaveDrass = async (form: DrassFormData) => {
    try {
      if (editDrassTarget) {
        await updateDrassEntry(editDrassTarget.id, form);
      } else {
        await addDrassEntry(form);
      }
      setDrassDialogOpen(false);
      setEditDrassTarget(null);
      await load();
    } catch (err: any) {
      console.error("Failed to save dross entry:", err);
      alert(err.message || "Failed to save dross entry.");
    }
  };

  const handleDeleteDrass = async () => {
    if (!deleteDrassTarget) return;
    setDeletingDrass(true);
    try {
      await deleteDrassEntry(deleteDrassTarget.id);
      setDeleteDrassTarget(null);
      await load();
    } catch (err) {
      console.error("Failed to delete dross entry:", err);
      alert("Failed to delete. Please try again.");
    } finally {
      setDeletingDrass(false);
    }
  };

  const handleApproveDrass = async (id: string) => {
    setApprovingDrassId(id);
    try {
      await approveDrassEntry(id);
      await load();
    } catch (err) {
      console.error("Failed to approve dross entry:", err);
      alert("Failed to approve. Please try again.");
    } finally {
      setApprovingDrassId(null);
    }
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const SortTh = ({ label, colKey, className = '' }: { label: string; colKey: string; className?: string }) => (
    <th
      onClick={() => requestSort(colKey)}
      className={`px-3 py-2 text-left border-b border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors select-none ${className}`}
    >
      <div className="flex items-center gap-1">
        {label} <ArrowUpDown size={10} className="opacity-40" />
      </div>
    </th>
  );

  const stickyHead = 'bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[10px]';
  const bodyCell = 'px-3 py-2 border-b border-slate-50 text-xs text-slate-700 whitespace-nowrap';

  return (
    <Box sx={{ maxWidth: '100%' }}>
      <style>{`
        .fg-grid-table th,
        .fg-grid-table td {
          border-bottom: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
          border-right: 1px solid ${isDark ? '#4a5568' : '#cbd5e1'} !important;
        }
        .fg-grid-table th:last-child,
        .fg-grid-table td:last-child {
          border-right: none !important;
        }
      `}</style>
      {/* ── Page Header ── */}
      <Box sx={{ mb: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
            Finished Goods
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Verify and approve production heats to Finished Goods Inventory
          </p>
        </Box>
      </Box>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <KpiCard
          icon={<Package size={20} />} label="Available Stock" loading={loading}
          value={fmtKg(analytics.totalAvailable)} sub="remaining weight"
        />
        <KpiCard
          icon={<IndianRupee size={20} />} label="Inventory Value" loading={loading}
          value={loading ? '...' : '₹' + (analytics.inventoryValue / 1000).toFixed(1) + 'K'}
          sub="at selling price"
        />
        <KpiCard
          icon={<Truck size={20} />} label="Total Dispatched" loading={loading}
          value={fmtKg(analytics.totalDispatched)} sub="across all heats"
        />
        <KpiCard
          icon={<Layers size={20} />} label="Total Production" loading={loading}
          value={fmtKg(analytics.totalOutput)} sub="good output"
        />
      </div>

      {/* ── Filters & View Controls ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchHeat}
              onChange={(e) => setSearchHeat(e.target.value)}
              placeholder="Search Heat No…"
              className="w-full h-10 pl-9 pr-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
            />
          </div>

          {/* Alloy Filter */}
          <select
            value={alloyFilter}
            onChange={(e) => setAlloyFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900 min-w-[140px]"
          >
            <option value="">All Alloys</option>
            {uniqueAlloys.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FinishedGoodStatus | '')}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900 min-w-[160px]"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {/* Light View Toggle */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200 w-full sm:w-auto sm:ml-auto">
            <button
              type="button"
              onClick={() => { setViewMode('group'); setSelectedAlloy(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'group'
                  ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              <BarChart3 size={12} /> Group by Alloy
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <TableIcon size={12} /> Table View
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => setViewMode('approval')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'approval'
                    ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span>Approval Queue</span>
                {unapprovedHeats.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    {unapprovedHeats.length}
                  </span>
                )}
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => setViewMode('drass')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'drass'
                    ? 'bg-white text-slate-900 border border-slate-200/80 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Layers size={12} /> Dross Management
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── APPROVAL QUEUE VIEW ── */}
      {viewMode === 'approval' && (
        <>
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
          <div 
            className="border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden mb-4"
            style={tableMaximized ? {
              position: 'fixed',
              top: '5vh',
              left: '5vw',
              width: '90vw',
              height: '90vh',
              zIndex: 1300,
              borderRadius: '12px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              backgroundColor: isDark ? '#161b27' : '#fff',
              borderColor: isDark ? '#2d3748' : '#e2e8f0',
            } : {
              backgroundColor: isDark ? '#161b27' : '#fff',
              borderColor: isDark ? '#2d3748' : '#e2e8f0',
            }}
          >
            <div 
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', borderBottom: isDark ? '1px solid #2d3748' : '1px solid #e2e8f0', backgroundColor: isDark ? '#1a2130' : '#f8fafc' }}
            >
              <div>
                <Typography sx={{ fontWeight: 800, fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {tableMaximized ? 'Pending Approvals Queue (Expanded View)' : 'Pending Approvals Queue'}
                </Typography>
                <Typography sx={{ fontSize: '10px', color: isDark ? '#64748b' : '#94a3b8' }}>
                  Heats must have complete Production and Cost Ledger entries before approval.
                </Typography>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Chip
                  label={`${sortedUnapprovedHeats.length} pending heats`}
                  size="small"
                  sx={{ bgcolor: isDark ? 'rgba(217, 119, 6, 0.15)' : '#fff8e1', color: isDark ? '#fbbf24' : '#b78103', fontWeight: 700, border: isDark ? '1px solid rgba(217, 119, 6, 0.3)' : '1px solid #ffe082', fontSize: '0.7rem' }}
                />
                <Tooltip title={tableMaximized ? "Close / Minimize" : "Maximize Table"}>
                  <IconButton size="small" onClick={() => setTableMaximized(!tableMaximized)} sx={{ color: 'text.secondary' }}>
                    {tableMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  </IconButton>
                </Tooltip>
              </div>
            </div>
            <div 
              className="overflow-x-auto"
              style={{ maxHeight: tableMaximized ? 'calc(90vh - 65px)' : '600px' }}
            >
            <table className="min-w-full text-left border-collapse fg-grid-table">
              <thead className={`${stickyHead} sticky top-0 z-20 shadow-sm`}>
                <tr>
                  <th className="px-3 py-2 border-b border-slate-200 w-12 text-center bg-slate-100 text-[10px] text-slate-600 font-bold uppercase tracking-wider">#</th>
                  {[
                    { label: 'Heat No', colKey: 'heatNo', align: 'left', width: 'w-32' },
                    { label: 'Date', colKey: 'date', align: 'left', width: 'w-32' },
                    { label: 'Alloy', colKey: 'alloyType', align: 'left', width: 'w-24' },
                    { label: 'Gross (kg)', colKey: 'totalInput', align: 'right', width: 'w-28' },
                    { label: 'Output (kg)', colKey: 'goodIngots', align: 'right', width: 'w-28' },
                    { label: 'Efficiency', colKey: 'efficiencyPercentage', align: 'right', width: 'w-24' },
                    { label: 'Production Ledger Proper', colKey: 'isProductionProper', align: 'center', width: 'w-40' },
                    { label: 'Cost Ledger Proper', colKey: 'isCostProper', align: 'center', width: 'w-40' },
                    { label: 'QC Report Proper', colKey: 'isQcProper', align: 'center', width: 'w-44' }
                  ].map((col) => (
                    <th
                      key={col.colKey}
                      onClick={() => handleAqSort(col.colKey)}
                      className={`px-3 py-2 border-b border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors select-none text-[10px] text-slate-600 font-bold uppercase tracking-wider ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.width}`}
                    >
                      <div className={`flex items-center gap-1 ${col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : ''}`}>
                        {col.label} <ArrowUpDown size={10} style={{ color: aqSortKey === col.colKey ? THEME_BLUE : '#94a3b8', opacity: aqSortKey === col.colKey ? 1 : 0.4 }} />
                      </div>
                    </th>
                  ))}
                  <th className="px-3 py-2 border-b border-slate-200 text-center w-36 text-[10px] text-slate-600 font-bold uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100 text-xs">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 11 }).map((__, j) => (
                        <td key={j} className="px-3 py-2.5"><Skeleton height={14} /></td>
                      ))}
                    </tr>
                  ))
                ) : sortedUnapprovedHeats.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-5 py-12 text-center text-slate-400 font-medium bg-slate-50/50">
                      No heats pending approval. All active heats are approved to Finished Goods!
                    </td>
                  </tr>
                ) : (
                  sortedUnapprovedHeats.map((row, idx) => {
                    const isEven = idx % 2 === 0;
                    const canApprove = row.isProductionProper && row.isCostProper && row.isQcProper;

                    // Build QC tooltip text
                    const qcTooltip = row.qcEntry
                      ? !row.qcEntry.supervisorSubmitted
                        ? 'QC report not yet submitted by supervisor'
                        : !row.qcEntry.verified
                        ? 'QC report not yet verified by admin'
                        : row.qcEntry.overallStatus !== 'PASS'
                        ? `QC failed — overall status: ${row.qcEntry.overallStatus}`
                        : ''
                      : 'No QC report found for this heat';

                    return (
                      <tr key={row.prod.id} className={`hover:bg-slate-50 transition-colors ${isEven ? 'bg-white' : 'bg-slate-50/20'}`}>
                        <td className="px-3 py-2.5 text-center text-slate-400 font-mono font-bold">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-bold text-[#0F3D5E]">
                          <Tooltip
                            title={<HeatHoverDetails heatNo={row.prod.heatNo} productionEntries={productionEntries} costEntries={costEntries} />}
                            placement="right"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  bgcolor: '#ffffff',
                                  color: '#0f172a',
                                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: 2,
                                  p: 0,
                                  maxWidth: 400,
                                }
                              }
                            }}
                          >
                            <span className="cursor-pointer hover:underline">{row.prod.heatNo}</span>
                          </Tooltip>
                        </td>
                        <td className="px-3 py-2.5">{fmtDate(row.prod.date)}</td>
                        <td className="px-3 py-2.5">
                          <Chip
                            label={row.prod.alloyType}
                            size="small"
                            sx={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0', fontWeight: 700, fontSize: '0.7rem', height: 20 }}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmtKg(row.prod.totalInput)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">{fmtKg(row.prod.goodIngots)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">
                          {row.prod.efficiencyPercentage !== undefined ? `${row.prod.efficiencyPercentage.toFixed(2)}%` : '—'}
                        </td>

                        {/* Production Ledger Proper */}
                        <td className="px-3 py-2.5 text-center">
                          <Tooltip
                            title={<ProductionHoverDetails prod={row.prod} />}
                            placement="left"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  bgcolor: '#ffffff',
                                  color: '#0f172a',
                                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: 2,
                                  p: 0,
                                  maxWidth: 400,
                                }
                              }
                            }}
                          >
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer">
                              Yes
                            </span>
                          </Tooltip>
                        </td>

                        {/* Cost Ledger Proper */}
                        <td className="px-3 py-2.5 text-center">
                          {row.costEntry ? (
                            <Tooltip
                              title={<CostHoverDetails cost={row.costEntry} />}
                              placement="left"
                              slotProps={{
                                tooltip: {
                                  sx: {
                                    bgcolor: '#ffffff',
                                    color: '#0f172a',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 2,
                                    p: 0,
                                    maxWidth: 400,
                                  }
                                }
                              }}
                            >
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                                  row.isCostProper
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {row.isCostProper ? 'Yes' : 'Incomplete'}
                              </span>
                            </Tooltip>
                          ) : (
                            <Tooltip title="No Cost Ledger entry found for this heat" placement="top" arrow>
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 cursor-help">
                                No
                              </span>
                            </Tooltip>
                          )}
                        </td>

                        {/* QC Report Proper */}
                        <td className="px-3 py-2.5 text-center">
                          {row.isQcProper && row.qcEntry ? (
                            <Tooltip
                              title={<QCHoverDetails qcEntry={row.qcEntry} />}
                              placement="left"
                              slotProps={{
                                tooltip: {
                                  sx: {
                                    bgcolor: '#ffffff',
                                    color: '#0f172a',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 2,
                                    p: 0,
                                    maxWidth: 400,
                                  }
                                }
                              }}
                            >
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer">
                                Yes
                              </span>
                            </Tooltip>
                          ) : row.qcEntry ? (
                            // Has a QC entry but not fully proper — still show details on hover
                            <Tooltip
                              title={<QCHoverDetails qcEntry={row.qcEntry} />}
                              placement="left"
                              slotProps={{
                                tooltip: {
                                  sx: {
                                    bgcolor: '#ffffff',
                                    color: '#0f172a',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 2,
                                    p: 0,
                                    maxWidth: 400,
                                  }
                                }
                              }}
                            >
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-help ${
                                  row.qcEntry.overallStatus === 'FAIL'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {row.qcEntry.overallStatus === 'FAIL' ? 'FAIL' : 'Pending'}
                              </span>
                            </Tooltip>
                          ) : (
                            // No QC entry at all — plain tooltip with text
                            <Tooltip title={qcTooltip} placement="top" arrow>
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 cursor-help">
                                Missing
                              </span>
                            </Tooltip>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-3 py-2.5 text-center">
                          <Tooltip
                            title={
                              !canApprove
                                ? !row.isCostProper
                                  ? 'Cost Ledger entry is missing or incomplete'
                                  : !row.isQcProper
                                  ? qcTooltip
                                  : ''
                                : ''
                            }
                            placement="top"
                            arrow
                          >
                            <span>
                              <Button
                                size="small"
                                variant="outlined"
                                disabled={!canApprove || approvingHeatNo === row.prod.heatNo}
                                onClick={() => handleApprove(row.prod, row.costEntry)}
                                sx={{
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  textTransform: 'none',
                                  borderRadius: '7px',
                                  px: 1.5,
                                  py: 0.35,
                                  ...(canApprove
                                    ? {
                                        bgcolor: '#ECFDF5',
                                        color: '#15803D',
                                        borderColor: '#BBF7D0',
                                        '&:hover': { bgcolor: '#D1FAE5', borderColor: '#86EFAC' },
                                      }
                                    : {}),
                                }}
                              >
                                {approvingHeatNo === row.prod.heatNo ? 'Approving…' : 'Approve Heat'}
                              </Button>
                            </span>
                          </Tooltip>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* ── DROSS MANAGEMENT VIEW ── */}
      {viewMode === 'drass' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-0">
            {/* Table Action Bar */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/70">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Dross Records</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage storage days, weights, and approvals for dross ledger
                </p>
              </div>
              <Button
                variant="contained"
                onClick={() => { setEditDrassTarget(null); setDrassDialogOpen(true); }}
                sx={{
                  textTransform: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  boxShadow: 'none',
                  bgcolor: '#D0EFEF',
                  color: '#0F4C5C',
                  border: '1px solid #AEE3E0',
                  '&:hover': { bgcolor: '#BBE7E6', boxShadow: 'none' },
                }}
                startIcon={<Package size={14} />}
              >
                Create Dross Entry
              </Button>
            </div>

            {/* Dross Table */}
            <div className="overflow-x-auto" style={{ maxHeight: '600px' }}>
              <table className="min-w-full text-left border-collapse fg-grid-table">
                <thead className={`${stickyHead} sticky top-0 z-20 shadow-sm`}>
                  <tr className="text-xs text-slate-500 font-semibold">
                    <th className="px-4 py-3 border-b border-slate-200 w-12 text-center bg-slate-100">#</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-32">Dross Code</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-44">Start & End Date</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-24 text-right">No of Days</th>
                    <th className="px-4 py-3 border-b border-slate-200">Heat Numbers</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-32 text-right">Gross Wt (kg)</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-32 text-right">Dispatched Wt (kg)</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-32 text-right">Remaining Wt (kg)</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-36 text-center">Status</th>
                    <th className="px-4 py-3 border-b border-slate-200 w-36 text-center bg-slate-100">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100 text-xs">
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 10 }).map((__, j) => (
                          <td key={j} className="px-4 py-3"><Skeleton height={14} /></td>
                        ))}
                      </tr>
                    ))
                  ) : drassEntries.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-slate-400 font-medium">
                        No dross records found. Click "Create Dross Entry" to add one.
                      </td>
                    </tr>
                  ) : (
                    drassEntries.map((row, idx) => {
                      const isEven = idx % 2 === 0;
                      const rowBg = isEven ? 'bg-white' : 'bg-slate-50';
                      const dispatchedWeight = Math.max(0, (row.grossWeightKg ?? 0) - (row.remainingWeightKg ?? 0));
                      return (
                        <tr key={row.id} className={`hover:bg-slate-50/70 transition-colors group ${rowBg}`}>
                          <td className="px-4 py-3 text-center text-slate-400 font-mono font-bold">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-700">
                            {row.drassCode}
                          </td>
                          <td className="px-4 py-3 text-slate-600 font-medium">
                            {fmtDate(row.startDate)} – {fmtDate(row.endDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold font-mono">
                            {row.storageDays ?? 0}
                          </td>
                          <td className="px-4 py-3">
                            <div className="grid grid-cols-2 gap-1 w-max">
                              {row.heatNumbers?.map((heatNo, i) => (
                                <Tooltip
                                  key={i}
                                  title={<HeatHoverDetails heatNo={heatNo} productionEntries={productionEntries} costEntries={costEntries} />}
                                  placement="top"
                                  slotProps={{
                                    tooltip: {
                                      sx: {
                                        bgcolor: '#ffffff',
                                        color: '#0f172a',
                                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 2,
                                        p: 0,
                                        maxWidth: 400,
                                      }
                                    }
                                  }}
                                >
                                  <Chip
                                    label={heatNo}
                                    size="small"
                                    variant="outlined"
                                    sx={{ cursor: 'pointer', height: 20, fontSize: '0.65rem', borderColor: '#cbd5e1', color: '#0F3D5E', bgcolor: '#f8fafc', fontWeight: 700 }}
                                  />
                                </Tooltip>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold font-mono">
                            {row.grossWeightKg?.toLocaleString()} kg
                          </td>
                          <td className="px-4 py-3 text-right font-semibold font-mono text-slate-600">
                            {dispatchedWeight.toLocaleString()} kg
                          </td>
                          <td className="px-4 py-3 text-right font-bold font-mono text-slate-900">
                            {row.remainingWeightKg?.toLocaleString()} kg
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Chip
                              label={row.status}
                              size="small"
                              variant="outlined"
                              sx={{
                                height: 20,
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                borderColor: row.status === 'Available' ? '#bbf7d0' : row.status === 'Dispatched' ? '#cbd5e1' : '#fde68a',
                                color: row.status === 'Available' ? '#15803d' : row.status === 'Dispatched' ? '#475569' : '#d97706',
                                bgcolor: row.status === 'Available' ? '#ecfdf5' : row.status === 'Dispatched' ? '#f1f5f9' : '#fffbeb',
                              }}
                            />
                          </td>
                          <td className="px-4 py-3 text-center sticky right-0 z-10 bg-inherit">
                            <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleApproveDrass(row.id)}
                                disabled={row.approved || row.status === 'Dispatched' || approvingDrassId === row.id}
                                className={`px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border cursor-pointer disabled:opacity-60 ${
                                  row.approved
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {row.approved ? 'Approved' : approvingDrassId === row.id ? 'Approving…' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditDrassTarget(row); setDrassDialogOpen(true); }}
                                className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteDrassTarget(row)}
                                className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── GROUP VIEW ── */}
      {viewMode === 'group' && (
        <div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} sx={{ borderRadius: 3, border: '1px solid #f1f5f9' }}>
                  <CardContent sx={{ p: 2.5 }}>
                    <Skeleton width={120} height={32} sx={{ mb: 2 }} />
                    <Skeleton width="100%" height={20} sx={{ mb: 1 }} />
                    <Skeleton width="80%" height={20} />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <Card sx={{ borderRadius: 3, border: '1px solid #f1f5f9' }}>
              <CardContent sx={{ py: 8, textAlign: 'center' }}>
                <Package size={40} className="mx-auto text-slate-300 mb-3" />
                <Typography color="text.secondary" sx={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  No finished goods found.
                </Typography>
                <Typography color="text.secondary" sx={{ fontSize: '0.8rem', mt: 0.5 }}>
                  Go to "Approval Queue" to approve heats into Finished Goods.
                </Typography>
              </CardContent>
            </Card>
          ) : selectedAlloy && selectedGroup ? (
            /* Drilldown view */
            <AlloyDetailView
              group={selectedGroup}
              isAdmin={isAdmin}
              onEdit={(entry) => setEditTarget(entry)}
              onBack={() => setSelectedAlloy(null)}
              productionEntries={productionEntries}
              costEntries={costEntries}
            />
          ) : (
            /* Overview cards grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((group) => (
                <AlloyOverviewCard
                  key={group.alloyType}
                  group={group}
                  onClick={() => setSelectedAlloy(group.alloyType)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── FLAT TABLE VIEW ── */}
      {viewMode === 'table' && (
        <>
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
          <div 
            className="border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden"
            style={tableMaximized ? {
              position: 'fixed',
              top: '5vh',
              left: '5vw',
              width: '90vw',
              height: '90vh',
              zIndex: 1300,
              borderRadius: '12px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              backgroundColor: isDark ? '#161b27' : '#fff',
              borderColor: isDark ? '#2d3748' : '#e2e8f0',
            } : {
              backgroundColor: isDark ? '#161b27' : '#fff',
              borderColor: isDark ? '#2d3748' : '#e2e8f0',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', borderBottom: isDark ? '1px solid #2d3748' : '1px solid #e2e8f0', backgroundColor: isDark ? '#1a2130' : '#f8fafc' }}>
              <Typography sx={{ fontWeight: 800, fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {tableMaximized ? 'Finished Goods Inventory (Expanded View)' : 'Finished Goods Inventory'}
              </Typography>
              <Tooltip title={tableMaximized ? "Close / Minimize" : "Maximize Table"}>
                <IconButton size="small" onClick={() => setTableMaximized(!tableMaximized)} sx={{ color: 'text.secondary' }}>
                  {tableMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </IconButton>
              </Tooltip>
            </div>
            <div 
              className="overflow-x-auto"
              style={{ maxHeight: tableMaximized ? 'calc(90vh - 120px)' : '600px' }}
            >
            <table className="min-w-full text-left border-collapse fg-grid-table">
              <thead className={`${stickyHead} sticky top-0 z-20 shadow-sm`}>
                <tr>
                  <th className="px-3 py-2 border-b border-slate-200 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-slate-100">#</th>
                  <SortTh label="Heat No" colKey="heatNo" className="sticky left-12 z-30 bg-slate-100 w-32 min-w-[128px] max-w-[128px]" />
                  <SortTh label="Date" colKey="productionDate" className="w-36 min-w-[144px] max-w-[144px]" />
                  <SortTh label="Gross (kg)" colKey="grossWeightKg" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Output (kg)" colKey="goodOutputKg" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Efficiency" colKey="efficiencyPercentage" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Pieces Produced" colKey="numberOfPieces" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Total Prod. Cost" colKey="productionCostPerKg" className="text-right w-32 min-w-[128px] max-w-[128px]" />
                  <SortTh label="Selling Price/kg" colKey="estimatedSellingPrice" className="text-right w-32 min-w-[128px] max-w-[128px]" />
                  <SortTh label="Dispatched Pcs" colKey="dispatchedPieces" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Remaining Pcs" colKey="remainingPieces" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Dispatched Wt" colKey="dispatchedWeightKg" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <SortTh label="Remaining Wt" colKey="remainingWeightKg" className="text-right w-28 min-w-[112px] max-w-[112px]" />
                  <th className="px-3 py-2 border-b border-slate-200 w-36 min-w-[144px] max-w-[144px]">Status</th>
                  {isAdmin && <th className="px-3 py-2 border-b border-slate-200 text-center w-24 min-w-[96px] max-w-[96px] sticky right-0 z-30 bg-slate-100">Actions</th>}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100 text-xs">
                {loading
                  ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: isAdmin ? 15 : 14 }).map((__, j) => (
                        <td key={j} className="px-3 py-2.5"><Skeleton height={14} /></td>
                      ))}
                    </tr>
                  ))
                  : paginated.length === 0
                    ? (
                      <tr>
                        <td colSpan={isAdmin ? 15 : 14} className="px-4 py-12 text-center text-slate-400 font-medium">
                          No records match the filters. Try approving heats from the Approval Queue.
                        </td>
                      </tr>
                    )
                    : paginated.map((row, idx) => {
                      const isEven = idx % 2 === 0;
                      const isFullyDispatched = row.status === 'Fully Dispatched';
                      const rowBg = isEven ? 'bg-white' : 'bg-slate-50';
                      const totalProdCostRow = (row.productionCostPerKg ?? 0) * (row.goodOutputKg ?? 0);
                      return (
                        <tr
                          key={row.id}
                          className={`hover:bg-slate-50/70 transition-colors group ${rowBg}`}
                          style={{ opacity: isFullyDispatched ? 0.42 : 1 }}
                        >
                          <td className={`${bodyCell} w-12 min-w-[48px] max-w-[48px] text-center text-slate-400 font-mono font-bold sticky left-0 ${rowBg} group-hover:bg-slate-50`}>
                            {(currentPage - 1) * pageSize + idx + 1}
                          </td>
                          <td className={`${bodyCell} font-bold sticky left-12 w-32 min-w-[128px] max-w-[128px] ${rowBg} group-hover:bg-slate-50 text-[#0F3D5E]`}>
                            <Tooltip
                              title={<HeatHoverDetails heatNo={row.heatNo} productionEntries={productionEntries} costEntries={costEntries} />}
                              placement="right"
                              slotProps={{
                                tooltip: {
                                  sx: {
                                    bgcolor: '#ffffff',
                                    color: '#0f172a',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 2,
                                    p: 0,
                                    maxWidth: 400,
                                  }
                                }
                              }}
                            >
                              <span className="cursor-pointer hover:underline">{row.heatNo}</span>
                            </Tooltip>
                          </td>
                          <td className={`${bodyCell} w-36 min-w-[144px] max-w-[144px]`}>{fmtDate(row.productionDate)}</td>
                          <td className={`${bodyCell} text-right font-mono w-28 min-w-[112px] max-w-[112px]`}>{fmtKg(row.grossWeightKg)}</td>
                          <td className={`${bodyCell} text-right font-mono font-semibold w-28 min-w-[112px] max-w-[112px]`}>{fmtKg(row.goodOutputKg)}</td>
                          <td className={`${bodyCell} text-right font-mono font-semibold text-emerald-700 w-28 min-w-[112px] max-w-[112px]`}>
                            {row.efficiencyPercentage !== undefined ? `${row.efficiencyPercentage.toFixed(2)}%` : '—'}
                          </td>
                          <td className={`${bodyCell} text-right font-mono w-28 min-w-[112px] max-w-[112px]`}>{row.numberOfPieces || 0}</td>
                          <td className={`${bodyCell} text-right font-mono text-slate-700 font-semibold w-32 min-w-[128px] max-w-[128px]`}>
                            {totalProdCostRow > 0 ? '₹' + totalProdCostRow.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '—'}
                          </td>
                          <td className={`${bodyCell} text-right font-mono text-slate-900 font-bold w-32 min-w-[128px] max-w-[128px]`}>{fmtMoney(row.estimatedSellingPrice)}</td>
                          <td className={`${bodyCell} text-right font-mono text-slate-700 w-28 min-w-[112px] max-w-[112px]`}>{(row.dispatchedPieces || 0).toLocaleString()}</td>
                          <td className={`${bodyCell} text-right font-mono font-bold w-28 min-w-[112px] max-w-[112px]`}>{(row.remainingPieces || 0).toLocaleString()}</td>
                          <td className={`${bodyCell} text-right font-mono text-slate-700 w-28 min-w-[112px] max-w-[112px]`}>{fmtKg(row.dispatchedWeightKg)}</td>
                          <td className={`${bodyCell} text-right font-mono font-bold w-28 min-w-[112px] max-w-[112px]`}>{fmtKg(row.remainingWeightKg)}</td>
                          <td className={`${bodyCell} w-36 min-w-[144px] max-w-[144px]`}><StatusBadge status={row.status} /></td>
                          {isAdmin && (
                            <td className={`${bodyCell} text-center sticky right-0 w-24 min-w-[96px] max-w-[96px] ${rowBg} group-hover:bg-slate-50`}>
                              <button
                                type="button"
                                onClick={() => setEditTarget(row)}
                                className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                }
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && sorted.length > 0 && (
            <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-semibold">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span>Show</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="bg-white border border-slate-300 rounded px-2 py-1"
                  >
                    {[10, 25, 50, 100].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <span>records</span>
                </div>
                <span>|</span>
                <span>
                  Showing {Math.min((currentPage - 1) * pageSize + 1, sorted.length)}–{Math.min(currentPage * pageSize, sorted.length)} of {sorted.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 border border-slate-300 rounded bg-white hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                {Array.from({ length: totalPages }).map((_, i) => {
                  const p = i + 1;
                  if (totalPages > 7 && Math.abs(p - currentPage) > 2 && p !== 1 && p !== totalPages) return null;
                  return (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={`px-2.5 py-1.5 border rounded transition-colors ${p === currentPage ? 'bg-slate-200 border-slate-300 text-slate-900 font-bold' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}`}
                    >
                      {p}
                    </button>
                  );
                })}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 border border-slate-300 rounded bg-white hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
        </>
      )}

      {/* ── Edit Dialog ── */}
      <EditDialog
        open={!!editTarget}
        entry={editTarget}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveEdit}
      />

      {/* ── Dross Entry Dialog ── */}
      <DrassDialog
        open={drassDialogOpen}
        entry={editDrassTarget}
        onClose={() => { setDrassDialogOpen(false); setEditDrassTarget(null); }}
        onSave={handleSaveDrass}
        finishedGoods={entries}
      />

      {/* ── Dross Delete Confirmation Dialog ── */}
      <Dialog
        open={!!deleteDrassTarget}
        onClose={() => setDeleteDrassTarget(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Dross Entry</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete dross code{' '}
            <strong>{deleteDrassTarget?.drassCode}</strong>? This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button onClick={() => setDeleteDrassTarget(null)} variant="outlined" disabled={deletingDrass}>
            Cancel
          </Button>
          <Button onClick={handleDeleteDrass} variant="contained" color="error" disabled={deletingDrass}>
            {deletingDrass ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// ─── DrassDialog Component (Dross Management Form) ───────────────────────────
interface DrassDialogProps {
  open: boolean;
  entry: DrassEntry | null;
  onClose: () => void;
  onSave: (form: DrassFormData) => Promise<void>;
  finishedGoods: FinishedGoodEntry[];
}

const DrassDialog = ({ open, entry, onClose, onSave, finishedGoods }: DrassDialogProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [form, setForm] = useState<DrassFormData>({
    drassCode: '',
    heatIds: [],
    heatNumbers: [],
    grossWeightKg: 0,
    remainingWeightKg: 0,
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    status: 'Pending Approval',
    remarks: '',
    createdBy: 'Akshay',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (entry) {
        setForm({
          drassCode: entry.drassCode ?? '',
          heatIds: entry.heatIds ?? [],
          heatNumbers: entry.heatNumbers ?? [],
          grossWeightKg: entry.grossWeightKg ?? 0,
          remainingWeightKg: entry.remainingWeightKg ?? 0,
          startDate: entry.startDate ? entry.startDate.toDate().toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          endDate: entry.endDate ? entry.endDate.toDate().toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          status: entry.status ?? 'Pending Approval',
          remarks: entry.remarks ?? '',
          createdBy: entry.createdBy ?? 'Akshay',
        });
      } else {
        setForm({
          drassCode: '',
          heatIds: [],
          heatNumbers: [],
          grossWeightKg: 0,
          remainingWeightKg: 0,
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
          status: 'Pending Approval',
          remarks: '',
          createdBy: 'Akshay',
        });
      }
      setError('');
    }
  }, [entry, open]);

  const handleSave = async () => {
    if (!form.drassCode.trim()) { setError('Dross Code is required.'); return; }
    if (form.heatIds.length === 0) { setError('Select at least one heat.'); return; }
    if (form.grossWeightKg < 0) { setError('Gross weight cannot be negative.'); return; }
    if (form.remainingWeightKg < 0) { setError('Remaining weight cannot be negative.'); return; }
    if (form.remainingWeightKg > form.grossWeightKg) { setError('Remaining weight cannot exceed gross weight.'); return; }
    if (new Date(form.startDate) > new Date(form.endDate)) { setError('Start Date cannot be after End Date.'); return; }

    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
      slotProps={{ paper: { className: isMobile ? 'text-slate-800 m-0 w-full h-full' : 'rounded-2xl text-slate-800' } }}
    >
      <DialogTitle className="flex items-center justify-between border-b border-slate-200 py-4 px-6 bg-white">
        <div>
          <Typography className="font-bold text-base leading-tight text-slate-900">
            {entry ? 'Edit Dross Entry' : 'Create Dross Entry'}
          </Typography>
          <Typography className="text-xs text-slate-500 font-normal mt-0.5">
            Specify heats and dross properties
          </Typography>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          sx={{ color: '#64748B', border: '1px solid #E2E8F0', width: 32, height: 32, borderRadius: '10px' }}
        >
          <X size={16} />
        </IconButton>
      </DialogTitle>

      <DialogContent className="py-5 px-6 space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">{error}</div>
        )}

        <TextField
          label="Dross Code *"
          fullWidth
          size="small"
          placeholder="e.g. DRS-0002"
          value={form.drassCode}
          onChange={(e) => setForm(p => ({ ...p, drassCode: e.target.value }))}
        />

        <FormControl fullWidth size="small">
          <InputLabel>Heats *</InputLabel>
          <Select
            multiple
            label="Heats *"
            value={form.heatIds}
            onChange={(e) => {
              const selectedIds = e.target.value as string[];
              const selectedNums = selectedIds.map(id => {
                const item = finishedGoods.find(fg => fg.id === id);
                return item ? item.heatNo : '';
              }).filter(Boolean);
              setForm(p => ({ ...p, heatIds: selectedIds, heatNumbers: selectedNums }));
            }}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((id) => {
                  const item = finishedGoods.find(fg => fg.id === id);
                  return <Chip key={id} label={item ? item.heatNo : id} size="small" />;
                })}
              </Box>
            )}
          >
            {finishedGoods.map((fg) => (
              <MenuItem key={fg.id} value={fg.id}>
                {fg.heatNo} ({fg.alloyType} · {fg.goodOutputKg} kg)
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Gross Weight (kg) *"
            type="number"
            fullWidth
            size="small"
            value={form.grossWeightKg || ''}
            onChange={(e) => setForm(p => ({ ...p, grossWeightKg: parseFloat(e.target.value) || 0 }))}
          />
          <TextField
            label="Remaining Weight (kg) *"
            type="number"
            fullWidth
            size="small"
            value={form.remainingWeightKg || ''}
            onChange={(e) => setForm(p => ({ ...p, remainingWeightKg: parseFloat(e.target.value) || 0 }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Start Date *"
            type="date"
            fullWidth
            size="small"
            value={form.startDate}
            onChange={(e) => setForm(p => ({ ...p, startDate: e.target.value }))}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="End Date *"
            type="date"
            fullWidth
            size="small"
            value={form.endDate}
            onChange={(e) => setForm(p => ({ ...p, endDate: e.target.value }))}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </div>

        <FormControl fullWidth size="small">
          <InputLabel>Status</InputLabel>
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm(p => ({ ...p, status: e.target.value as DrassStatus }))}
          >
            <MenuItem value="Pending Approval">Pending Approval</MenuItem>
            <MenuItem value="Available">Available</MenuItem>
            <MenuItem value="Dispatched">Dispatched</MenuItem>
          </Select>
        </FormControl>

        <TextField
          label="Created By"
          fullWidth
          size="small"
          value={form.createdBy}
          onChange={(e) => setForm(p => ({ ...p, createdBy: e.target.value }))}
        />

        <TextField
          label="Remarks"
          fullWidth
          size="small"
          multiline
          rows={2}
          value={form.remarks}
          onChange={(e) => setForm(p => ({ ...p, remarks: e.target.value }))}
        />
      </DialogContent>

      <DialogActions className="border-t border-slate-100 py-3 px-6 gap-2 bg-slate-50/50">
        <Button onClick={onClose} variant="outlined" disabled={saving} className="text-slate-600 border-slate-300 rounded-lg px-4">
          Cancel
        </Button>
        <Button onClick={handleSave} variant="contained" disabled={saving} sx={{ backgroundColor: '#0B0F17', '&:hover': { backgroundColor: '#1E293B' } }} className="text-white rounded-lg px-6 font-semibold">
          {saving ? <CircularProgress size={16} className="text-white" /> : entry ? 'Update Entry' : 'Create Entry'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FinishedGoodsPage;
