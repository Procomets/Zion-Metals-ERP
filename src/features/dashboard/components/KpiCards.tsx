import { Box, Skeleton, Typography } from '@mui/material';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import type { KpiData } from '../types/dashboard.types';

const formatValue = (kpi: KpiData): string => {
  const v = kpi.value;
  if (kpi.format === 'weight') {
    if (v >= 1000) return (v / 1000).toFixed(2) + ' T';
    return v.toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' kg';
  }
  if (kpi.format === 'percent') return v.toFixed(1) + '%';
  if (kpi.format === 'currency') return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (kpi.format === 'hours') return v.toFixed(1) + ' hrs';
  return v.toLocaleString('en-IN');
};

const calcChange = (curr: number, prev: number): number => {
  if (prev === 0) return curr > 0 ? 100 : 0;
  return ((curr - prev) / prev) * 100;
};

interface KpiCardProps {
  kpi: KpiData;
  loading: boolean;
}

const KpiCard = ({ kpi, loading }: KpiCardProps) => {
  const change = calcChange(kpi.value, kpi.prevValue);
  const isPositive = change >= 0;
  const isNeutral = Math.abs(change) < 0.1;
  const changeColor = isNeutral ? '#64748b' : isPositive ? '#15803d' : '#dc2626';
  const ChangIcon = isNeutral ? Minus : isPositive ? ArrowUpRight : ArrowDownRight;

  return (
    <div className="pdf-printable-card rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] h-full flex flex-col justify-between">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">
        {kpi.label}
      </p>

      {/* Value */}
      {loading ? (
        <Skeleton width={100} height={32} className="mt-1.5" />
      ) : (
        <p className="text-2xl font-bold text-slate-900 tracking-tight mt-1 leading-tight">
          {formatValue(kpi)}
        </p>
      )}

      {/* Trend */}
      {loading ? (
        <Skeleton width={80} height={16} sx={{ mt: 1 }} />
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
          <Box sx={{ color: changeColor, display: 'flex', alignItems: 'center' }}>
            <ChangIcon size={13} />
          </Box>
          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: changeColor }}>
            {isNeutral ? '—' : `${Math.abs(change).toFixed(1)}%`}
          </Typography>
          {!isNeutral && (
            <Typography sx={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 500 }}>
              vs prev period
            </Typography>
          )}
        </Box>
      )}
    </div>
  );
};

interface Props {
  kpis: KpiData[];
  loading: boolean;
}

const KpiCards = ({ kpis, loading }: Props) => (
  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
    {kpis.map((kpi) => (
      <KpiCard key={kpi.label} kpi={kpi} loading={loading} />
    ))}
  </div>
);

export default KpiCards;
