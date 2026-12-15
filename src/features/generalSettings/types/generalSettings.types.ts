import { Timestamp } from 'firebase/firestore';

export interface SupervisorMasterEntry {
  id: string;
  name: string;
  normalizedName: string;
  contactNo?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FurnaceMasterEntry {
  id: string;
  furnaceNo: string;
  normalizedFurnaceNo: string;
  description?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OperatorMasterEntry {
  id: string;
  name: string;
  normalizedName: string;
  contactNo?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaxIssueSettings {
  // Issuer Business Profile
  companyName: string;
  gstin: string;
  addressLine1: string;
  addressLine2: string;
  cityState: string;
  gstStateCode: string;
  pinCode: string;
  pan: string;
  defaultHsnSac: string;
  officialPhone: string;
  contactNoDc: string;
  billingEmail: string;
  tagline: string;

  // Remittance Bank Details
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankBranch: string;
  upiId: string;

  // Default GST Tax Rates
  cgstRate: number;
  sgstRate: number;
  igstRate: number;

  // Invoice Declaration & Authorised Signatory
  signatoryName: string;
  signatoryDesignation: string;
  legalDeclaration: string;
  termsAndConditions: string;
}
