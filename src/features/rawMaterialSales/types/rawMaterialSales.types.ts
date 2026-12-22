import { Timestamp } from 'firebase/firestore';
import type { BillingPartyInfo } from '../../invoiceDc/types/invoiceDc.types';

export interface RawMaterialSaleItem {
  materialDocId: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  hsnSacCode: string;
  unit: string;
  availableQtyAtSale: number;
  quantity: number;
  sellingPricePerUnit: number;
  amount: number;
}

export interface RawMaterialSaleEntry {
  id: string;
  saleNumber: string;       // e.g. RMS-0001
  invoiceNo: string;        // e.g. ZM/RM/26-27/001
  dcNo: string;             // e.g. DC/RM/26-27/001
  saleDate: string;         // YYYY-MM-DD

  customerId: string;
  customerName: string;
  buyer: BillingPartyInfo;
  consignee: BillingPartyInfo;

  items: RawMaterialSaleItem[];

  totalQuantity: number;
  taxableValue: number;
  isInterstate: boolean;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;

  vehicleNumber: string;
  driverName: string;
  dispatchedThrough: string;
  destination: string;
  modeOfPayment: string;
  remarks: string;

  // Optional e-Invoice / e-Way Bill fields
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  ewbNo?: string;
  approxDistanceKm?: string;

  createdBy: string;
  createdAt: Timestamp;
  updatedBy?: string;
  updatedAt: Timestamp;
}

export interface RawMaterialSaleItemForm {
  materialDocId: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  hsnSacCode: string;
  unit: string;
  availableQty: number;
  quantity: number | '';
  sellingPricePerUnit: number | '';
}

export interface RawMaterialSaleFormData {
  saleDate: string;
  invoiceNo: string;
  dcNo: string;
  customerId: string;
  customerName: string;
  buyer: BillingPartyInfo;
  consignee: BillingPartyInfo;
  items: RawMaterialSaleItemForm[];
  isInterstate: boolean;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  vehicleNumber: string;
  driverName: string;
  dispatchedThrough: string;
  destination: string;
  modeOfPayment: string;
  remarks: string;
  irn: string;
  ackNo: string;
  ackDate: string;
  ewbNo: string;
  approxDistanceKm: string;
}

export const getEmptyRawMaterialSaleForm = (): RawMaterialSaleFormData => ({
  saleDate: new Date().toISOString().slice(0, 10),
  invoiceNo: '',
  dcNo: '',
  customerId: '',
  customerName: '',
  buyer: { name: '', address: '', gstin: '', stateName: '', stateCode: '' },
  consignee: { name: '', address: '', gstin: '', stateName: '', stateCode: '' },
  items: [],
  isInterstate: false,
  cgstRate: 9,
  sgstRate: 9,
  igstRate: 18,
  vehicleNumber: '',
  driverName: '',
  dispatchedThrough: 'BY ROAD',
  destination: '',
  modeOfPayment: 'IMMEDIATE',
  remarks: '',
  irn: '',
  ackNo: '',
  ackDate: '',
  ewbNo: '',
  approxDistanceKm: '',
});
