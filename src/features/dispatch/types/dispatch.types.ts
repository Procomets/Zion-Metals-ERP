import { Timestamp } from 'firebase/firestore';

// ─── Dispatch Item (one heat per item) ───────────────────────────────────────
export interface DispatchItem {
  finishedGoodsId: string;
  heatNo: string;
  availableWeightKg: number;
  availablePieces: number;
  dispatchWeightKg: number;
  dispatchPieces: number;
}

// ─── Firestore Document ───────────────────────────────────────────────────────
export interface DispatchEntry {
  id: string;
  dispatchNumber: string;

  dispatchDate: Timestamp;

  // Customer
  customerId: string;
  customerName: string;
  customerCode?: string; // Resolved from vendor code
  vendor?: any;          // Resolved matched VendorMaster object

  alloyType: string;

  // Line items
  dispatchItems: DispatchItem[];

  // Totals
  totalDispatchWeightKg: number;
  totalDispatchPieces: number;

  // Logistics
  vehicleNumber: string;
  driverName: string;
  remarks: string;

  // Pricing, GST & Invoice/DC Details
  sellingPricePerKg?: number;
  gstType?: 'IGST' | 'CGST_SGST' | 'CUSTOM_GST' | 'NO_GST';
  cgstRate?: number;
  sgstRate?: number;
  igstRate?: number;
  paymentTerms?: string;
  buyerOrderNo?: string;
  buyerOrderDate?: string;
  dispatchedThrough?: string;
  destination?: string;
  billOfLadingNo?: string;
  termsOfDelivery?: string;
  transporterName?: string;
  approxDistanceKm?: number;

  // Audit
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Form Data ────────────────────────────────────────────────────────────────
export type DispatchGstType = 'IGST' | 'CGST_SGST' | 'CUSTOM_GST' | 'NO_GST';

export interface DispatchFormData {
  dispatchDate: string;            // ISO date string for the form
  customerId: string;
  customerName: string;
  alloyType: string;
  dispatchItems: DispatchItemForm[];
  vehicleNumber: string;
  driverName: string;
  remarks: string;
  sellingPricePerKg: number | '';
  gstType: DispatchGstType;
  cgstRate: number | '';
  sgstRate: number | '';
  igstRate: number | '';
  paymentTerms: string;
  buyerOrderNo: string;
  buyerOrderDate: string;
  dispatchedThrough: string;
  destination: string;
  billOfLadingNo: string;
  termsOfDelivery: string;
  transporterName: string;
  approxDistanceKm: number | '';
}

export interface DispatchItemForm {
  finishedGoodsId: string;
  heatNo: string;
  availableWeightKg: number;
  availablePieces: number;
  dispatchWeightKg: number | '';
  dispatchPieces: number | '';
}

export const getEmptyDispatchForm = (): DispatchFormData => ({
  dispatchDate: new Date().toISOString().slice(0, 10),
  customerId: '',
  customerName: '',
  alloyType: '',
  dispatchItems: [],
  vehicleNumber: '',
  driverName: '',
  remarks: '',
  sellingPricePerKg: '',
  gstType: 'CGST_SGST',
  cgstRate: 9,
  sgstRate: 9,
  igstRate: 0,
  paymentTerms: 'IMMEDIATE',
  buyerOrderNo: '',
  buyerOrderDate: '',
  dispatchedThrough: 'BY ROAD',
  destination: '',
  billOfLadingNo: '',
  termsOfDelivery: '',
  transporterName: '',
  approxDistanceKm: '',
});
