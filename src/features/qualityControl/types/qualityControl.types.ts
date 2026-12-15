import { Timestamp } from 'firebase/firestore';

// ─── Element Result ───────────────────────────────────────────────────────────
export interface QCElement {
  element: string;
  minValue: number;
  maxValue: number;
  observedValue: number;
  unit: string;
  status: 'PASS' | 'FAIL';
}

// ─── Quality Control Document (Firestore: qualityControl collection) ──────────
export interface QualityControlEntry {
  id: string;

  // Identity
  qualityControlId: string;      // e.g. "AUTO_GENERATED"
  productionId?: string;         // immutable Process ID e.g. "PRD-001"
  heatNo: string;                // e.g. "HEAT-TEST"
  productionLedgerId: string;    // reference to productionLedger doc
  finishedGoodsId: string;       // reference to finishedGoods doc
  date: Timestamp;

  // Production details
  alloyType: string;
  furnaceNo: string;
  operatorName: string;
  supervisorName: string;

  // Shift
  shiftStartTime: string;
  shiftStartPeriod: 'AM' | 'PM';
  shiftEndTime: string;
  shiftEndPeriod: 'AM' | 'PM';

  // Test elements
  elements: QCElement[];
  overallStatus: 'PASS' | 'FAIL';

  // Supervisor submission
  supervisorSubmitted: boolean;
  supervisorSubmittedAt: Timestamp;

  // Admin verification
  verified: boolean;
  verifiedBy: string;
  verifiedAt: Timestamp;
  verificationRemarks: string;

  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Notification Document (Firestore: notifications collection) ──────────────
export interface QCNotification {
  id: string;
  alloyType: string;
  createdAt: Timestamp;
  heatNo: string;
  isRead: boolean;
  message: string;
  productionLedgerId: string;
  referenceId: string;
  targetRole: string;
  type: string;
}

export interface CreateQCEntryInput {
  notificationId?: string;
  productionId?: string;
  heatNo: string;
  productionLedgerId: string;
  alloyType: string;
  date: Timestamp;
  furnaceNo: string;
  operatorName: string;
  supervisorName: string;
  shiftStartTime: string;
  shiftStartPeriod: 'AM' | 'PM';
  shiftEndTime: string;
  shiftEndPeriod: 'AM' | 'PM';
  elements: QCElement[];
  overallStatus: 'PASS' | 'FAIL';
}
