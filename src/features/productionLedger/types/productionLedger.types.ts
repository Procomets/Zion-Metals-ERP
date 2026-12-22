import { Timestamp } from 'firebase/firestore';

// ─── Material sub-document (stored per record) ───────────────────────────────
export interface ProductionMaterialEntry {
  materialId: string;          // e.g. "MAT001"
  materialCode: string;        // e.g. "RTR"
  materialName: string;        // e.g. "Return Scrap"
  weightKg: number;
  efficiencyPercentage: number; // from materialMaster at time of entry
}

// ─── Firestore document ───────────────────────────────────────────────────────
export interface ProductionLedgerEntry {
  id: string;
  serialNo: number;
  productionId?: string;
  heatNo: string;
  date: Timestamp;
  alloyType: string;
  supervisorName?: string;
  employeeName?: string;
  role?: string;
  materials: ProductionMaterialEntry[];  // dynamic — no fixed fields
  totalInput: number;
  goodIngots: number;
  totalPieces?: number;
  noOfPieces?: number;
  efficiencyStatus?: string;
  efficiencyPercentage: number;
  remarks?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;

  // New fields
  furnaceNo?: string;
  operatorName?: string;
  shiftStartTime?: string;
  shiftStartPeriod?: 'AM' | 'PM';
  shiftEndTime?: string;
  shiftEndPeriod?: 'AM' | 'PM';
  expectedEfficiencyPercentage?: number;
  actualEfficiencyPercentage?: number;
  totalInputKg?: number;
  goodIngotsKg?: number;
  badIngotsKg?: number;
  notified?: boolean;
}

// ─── Form data (used in dialog) ───────────────────────────────────────────────
export interface ProductionLedgerFormData {
  productionId: string;
  heatNo: string;
  date: string;           // ISO date string "YYYY-MM-DD"
  alloyType: string;
  supervisorName: string;
  goodIngots: number;
  badIngotsKg: number;
  totalPieces: number;
  noOfPieces: number;
  efficiencyStatus: string;
  remarks: string;
  materials: ProductionMaterialEntry[];

  // New fields
  furnaceNo: string;
  operatorName: string;
  shiftStartTime: string;
  shiftStartPeriod: 'AM' | 'PM';
  shiftEndTime: string;
  shiftEndPeriod: 'AM' | 'PM';
  expectedEfficiencyPercentage: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
export const calcTotalInput = (materials: ProductionMaterialEntry[]): number =>
  materials.reduce((sum, m) => sum + (Number(m.weightKg) || 0), 0);

export const calcEfficiency = (goodIngots: number, totalInput: number): number =>
  totalInput > 0 ? parseFloat(((goodIngots / totalInput) * 100).toFixed(2)) : 0;

export const calcEfficiencyStatus = (
  efficiency: number,
  totalInput: number,
  goodIngots: number,
  expectedEfficiency = 90
): string => {
  if (totalInput <= 0 || goodIngots <= 0) return '';
  const target = expectedEfficiency > 0 ? expectedEfficiency : 90;
  if (efficiency >= target) return 'Good';
  if (efficiency >= Math.max(0, target - 15)) return 'Normal';
  return 'Poor';
};

export const getCurrentTime24 = (): string => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

export const format24To12Parts = (
  time24: string
): { time12: string; period: 'AM' | 'PM' } => {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time24 || '').trim());
  if (!match) return { time12: time24 || '', period: 'AM' };
  const h24 = parseInt(match[1], 10);
  const mins = match[2];
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    time12: `${String(h12).padStart(2, '0')}:${mins}`,
    period,
  };
};

export const parseTimeTo24 = (timeStr?: string, period?: 'AM' | 'PM'): string => {
  const raw = (timeStr || '').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const mins = match[2];
  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${mins}`;
};

export const generateNextProductionId = (entries: ProductionLedgerEntry[]): string => {
  const maxNum = entries.reduce((max, e) => {
    const fromProdId = e.productionId ? parseInt(e.productionId.replace(/\D/g, ''), 10) : NaN;
    const candidate = !isNaN(fromProdId) ? fromProdId : (e.serialNo || 0);
    return Math.max(max, candidate);
  }, 0);
  return `PRD-${String(maxNum + 1).padStart(3, '0')}`;
};

// Build an empty form pre-populated with active materials from Master
export const buildEmptyForm = (
  activeMaterials: { id: string; materialCode: string; materialName: string; efficiencyPercentage: number }[],
  nextProductionId = 'PRD-001'
): ProductionLedgerFormData => ({
  productionId: nextProductionId,
  heatNo: '',
  date: new Date().toISOString().split('T')[0],
  alloyType: '',
  supervisorName: '',
  goodIngots: 0,
  badIngotsKg: 0,
  totalPieces: 0,
  noOfPieces: 0,
  efficiencyStatus: '',
  remarks: '',
  furnaceNo: '',
  operatorName: '',
  shiftStartTime: getCurrentTime24(),
  shiftStartPeriod: new Date().getHours() >= 12 ? 'PM' : 'AM',
  shiftEndTime: '',
  shiftEndPeriod: 'AM',
  expectedEfficiencyPercentage: 90,
  materials: activeMaterials.map((m) => ({
    materialId: m.id,
    materialCode: m.materialCode,
    materialName: m.materialName,
    weightKg: 0,
    efficiencyPercentage: m.efficiencyPercentage,
  })),
});

