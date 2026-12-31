import { Timestamp } from 'firebase/firestore';

export type GstGspProvider = 'ClearTax' | 'MastersIndia' | 'Cygnet' | 'IRIS' | 'Custom';
export type GstEnvironment = 'Sandbox' | 'Production';

export interface GstApiConfig {
  enabled: boolean;
  provider: GstGspProvider;
  environment: GstEnvironment;
  gstin: string;
  apiUsername: string;
  apiPassword: string;
  clientId: string;
  clientSecret: string;
  eInvoiceEndpoint: string;
  ewayBillEndpoint: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_GST_API_CONFIG: GstApiConfig = {
  enabled: false,
  provider: 'ClearTax',
  environment: 'Sandbox',
  gstin: '',
  apiUsername: '',
  apiPassword: '',
  clientId: '',
  clientSecret: '',
  eInvoiceEndpoint:
    import.meta.env.VITE_GST_E_INVOICE_ENDPOINT ||
    'https://zion-metals-erp.vercel.app/api/generateEInvoice',
  ewayBillEndpoint:
    import.meta.env.VITE_GST_E_WAY_BILL_ENDPOINT ||
    'https://zion-metals-erp.vercel.app/api/generateEWayBill',
};

export interface BillingPartyInfo {
  name: string;
  address: string;
  gstin: string;
  stateName: string;
  stateCode: string;
}

export interface DispatchBillingDoc {
  id: string;
  dispatchId: string;
  dispatchNumber: string;
  dispatchDateStr: string;

  // Document Identifiers
  invoiceNo: string;
  invoiceDate: string;      // YYYY-MM-DD
  dcNo: string;
  dcDate: string;           // YYYY-MM-DD
  referenceNoDate: string;
  buyersOrderNo: string;
  buyersOrderDate: string;
  dispatchDocNo: string;
  dispatchedThrough: string;
  destination: string;
  billOfLadingNo: string;
  modeOfPayment: string;
  otherReferences: string;
  deliveryNoteDate: string;
  dcTerms: string;

  // Parties
  consignee: BillingPartyInfo;
  buyer: BillingPartyInfo;

  // Goods & Tax
  alloyType: string;
  description: string;
  hsnSac: string;
  quantityKg: number;
  pieces: number;
  ratePerKg: number;
  unit: string;
  lineItems?: Array<{
    description: string;
    hsnSac: string;
    quantity: number;
    rate: number;
    unit: string;
    amount: number;
  }>;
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
  dcShowRate: boolean;
  dcTaxNil: boolean;

  // Logistics
  vehicleNumber: string;
  driverName: string;

  // e-Invoice (IRP) Fields
  irn: string;
  ackNo: string;
  ackDate: string;
  signedQRCode: string;
  eInvoiceStatus: 'Not Generated' | 'Generated' | 'API Pending';

  // e-Way Bill Fields
  ewbNo: string;
  ewbGeneratedDate: string;
  ewbValidUpto: string;
  supplyType: string;
  transactionType: string;
  transportMode: string;
  approxDistanceKm: string;
  transporterId: string;
  transporterName: string;
  cewbNo: string;
  ewayBillStatus: 'Not Generated' | 'Generated' | 'API Pending';

  createdBy?: string;
  createdAt?: Timestamp;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export type DispatchBillingFormData = Omit<
  DispatchBillingDoc,
  'id' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt'
>;
