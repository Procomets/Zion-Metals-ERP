import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type { DispatchEntry } from '../../dispatch/types/dispatch.types';
import type { VendorMaster } from '../../vendorMaster/types/vendorMaster.types';
import type { AlloyMaster } from '../../alloyMaster/types/alloyMaster.types';
import type { CostLedgerEntry } from '../../costLedger/types/costLedger.types';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import {
  DEFAULT_GST_API_CONFIG,
  type DispatchBillingDoc,
  type DispatchBillingFormData,
  type GstApiConfig,
} from '../types/invoiceDc.types';
const BILLING_COL = 'dispatchBillingDocs';
const SETTINGS_COL = 'settings';
const GST_API_DOC = 'gstApiConfig';

export const getFinancialYear = (d = new Date()): string => {
  const month = d.getMonth() + 1;
  const fullYear = d.getFullYear();
  const startYear = month < 4 ? fullYear - 1 : fullYear;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
};

const round2 = (n: number): number => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const fmtIsoDateDisplay = (isoDate: string): string => {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '-');
};

export const generateNextSeqNumber = (
  existingDocs: DispatchBillingDoc[],
  field: 'invoiceNo' | 'dcNo',
  prefixBase: string,
  date = new Date()
): string => {
  const fy = getFinancialYear(date);
  const prefix = `${prefixBase}/${fy}/`;
  let maxNum = 0;
  for (const item of existingDocs) {
    const val = item[field] || '';
    if (val.startsWith(prefix)) {
      const n = parseInt(val.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
};

export const recalculateBillingTotals = (
  form: DispatchBillingFormData
): DispatchBillingFormData => {
  const qty = Number(form.quantityKg) || 0;
  const rate = Number(form.ratePerKg) || 0;
  const taxableValue = round2(qty * rate);

  const cgstRate = form.isInterstate ? 0 : Number(form.cgstRate) || 0;
  const sgstRate = form.isInterstate ? 0 : Number(form.sgstRate) || 0;
  const igstRate = form.isInterstate ? Number(form.igstRate) || 0 : 0;

  const cgstAmount = form.isInterstate ? 0 : round2((taxableValue * cgstRate) / 100);
  const sgstAmount = form.isInterstate ? 0 : round2((taxableValue * sgstRate) / 100);
  const igstAmount = form.isInterstate ? round2((taxableValue * igstRate) / 100) : 0;

  const grossBeforeRound = round2(taxableValue + cgstAmount + sgstAmount + igstAmount);
  const roundedTotal = Math.round(grossBeforeRound);
  const roundOff = round2(roundedTotal - grossBeforeRound);

  return {
    ...form,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount: roundedTotal,
  };
};

const formatVendorAddress = (vendor?: VendorMaster): string => {
  if (!vendor?.companyAddress) return '';
  const a = vendor.companyAddress;
  return [a.addressLine1, a.addressLine2, a.city, a.district, a.state, a.pinCode]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(', ');
};

/**
 * Builds an auto-populated billing document strictly from a completed Dispatch entry
 * plus Vendor Master, Alloy Master (HSN/SAC), Cost Ledger (Sold/Selling rate), and General Settings.
 */
export const buildBillingDefaultsFromDispatch = (
  dispatch: DispatchEntry,
  vendor: VendorMaster | undefined,
  alloy: AlloyMaster | undefined,
  costEntries: CostLedgerEntry[],
  taxSettings: TaxIssueSettings,
  existingDocs: DispatchBillingDoc[]
): DispatchBillingFormData => {
  const dispIso =
    dispatch.dispatchDate instanceof Timestamp
      ? dispatch.dispatchDate.toDate().toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  // Match rate from Cost Ledger (prefer soldPricePerKg on matching heatNo, else sellingPricePerKg)
  const heatNos = new Set((dispatch.dispatchItems || []).map((i) => i.heatNo));
  const matchedCost =
    costEntries.find((c) => heatNos.has(c.heatNo)) ||
    costEntries.find((c) => c.alloyType === dispatch.alloyType);

  const suggestedRate =
    Number(matchedCost?.soldPricePerKg) > 0
      ? Number(matchedCost?.soldPricePerKg)
      : Number(matchedCost?.sellingPricePerKg) > 0
      ? Number(matchedCost?.sellingPricePerKg)
      : 0;

  const sellerStateCode = (taxSettings.gstStateCode || '33').trim();
  const buyerStateCode = (
    vendor?.companyAddress?.stateCode ||
    (vendor?.gstNumber ? vendor.gstNumber.slice(0, 2) : '') ||
    sellerStateCode
  ).trim();
  const isInterstate = Boolean(buyerStateCode && sellerStateCode && buyerStateCode !== sellerStateCode);

  const partyInfo = {
    name: (vendor?.legalCompanyName || vendor?.vendorName || dispatch.customerName || '').toUpperCase(),
    address: formatVendorAddress(vendor).toUpperCase(),
    gstin: (vendor?.gstNumber || '').toUpperCase(),
    stateName: vendor?.companyAddress?.state || (isInterstate ? '' : 'Tamil Nadu'),
    stateCode: buyerStateCode,
  };

  const alloyDesc = alloy?.alloyName
    ? `${alloy.alloyName.toUpperCase()} (${dispatch.alloyType})`
    : `ALUMINIUM INGOTS (${dispatch.alloyType})`;

  const hsnSac = (alloy?.hsnSacCode || taxSettings.defaultHsnSac || '76012010').trim();

  const baseForm: DispatchBillingFormData = {
    dispatchId: dispatch.id,
    dispatchNumber: dispatch.dispatchNumber,
    dispatchDateStr: dispIso,
    invoiceNo: generateNextSeqNumber(existingDocs, 'invoiceNo', 'ZM'),
    invoiceDate: dispIso,
    dcNo: generateNextSeqNumber(existingDocs, 'dcNo', 'DC'),
    dcDate: dispIso,
    referenceNoDate: dispatch.dispatchNumber,
    buyersOrderNo: '',
    buyersOrderDate: '',
    dispatchDocNo: dispatch.dispatchNumber,
    dispatchedThrough: 'BY ROAD',
    destination: (vendor?.companyAddress?.city || '').toUpperCase(),
    billOfLadingNo: `dt. ${fmtIsoDateDisplay(dispIso)}`,
    modeOfPayment: 'IMMEDIATE',
    otherReferences: '',
    deliveryNoteDate: dispIso,
    dcTerms: 'THIS MATERIAL IS NOT FOR SALE ONLY FOR WEIGHT PURPOSE ONLY AFTER RETURNABLE TO COMPANY',

    consignee: { ...partyInfo },
    buyer: { ...partyInfo },

    alloyType: dispatch.alloyType,
    description: alloyDesc,
    hsnSac,
    quantityKg: Number(dispatch.totalDispatchWeightKg) || 0,
    pieces: Number(dispatch.totalDispatchPieces) || 0,
    ratePerKg: suggestedRate,
    unit: 'KGS',
    taxableValue: 0,
    isInterstate,
    cgstRate: Number(taxSettings.cgstRate) || 9,
    sgstRate: Number(taxSettings.sgstRate) || 9,
    igstRate: Number(taxSettings.igstRate) || 18,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    roundOff: 0,
    totalAmount: 0,
    dcShowRate: true,
    dcTaxNil: true,

    vehicleNumber: (dispatch.vehicleNumber || '').toUpperCase(),
    driverName: dispatch.driverName || '',

    irn: '',
    ackNo: '',
    ackDate: '',
    signedQRCode: '',
    eInvoiceStatus: 'Not Generated',

    ewbNo: '',
    ewbGeneratedDate: '',
    ewbValidUpto: '',
    supplyType: 'Outward-Supply',
    transactionType: 'Regular',
    transportMode: '1 - Road',
    approxDistanceKm: '',
    transporterId: '',
    transporterName: '',
    cewbNo: '',
    ewayBillStatus: 'Not Generated',
  };

  return recalculateBillingTotals(baseForm);
};

// ─── Firestore Subscriptions & CRUD ──────────────────────────────────────────
export const subscribeDispatchBillingDocs = (
  callback: (docs: DispatchBillingDoc[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  return onSnapshot(
    collection(db, BILLING_COL),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DispatchBillingDoc));
      callback(list);
    },
    (err) => {
      console.warn('Dispatch billing subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const saveDispatchBillingDoc = async (
  form: DispatchBillingFormData,
  userName: string
): Promise<DispatchBillingDoc> => {
  const recalculated = recalculateBillingTotals(form);
  const docId = form.dispatchId; // One billing doc per dispatch entry
  const ref = doc(db, BILLING_COL, docId);
  await setDoc(
    ref,
    {
      ...recalculated,
      updatedBy: userName,
      updatedAt: serverTimestamp(),
      createdBy: userName,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
  return { id: docId, ...recalculated };
};

export const deleteDispatchBillingDoc = async (dispatchId: string): Promise<void> => {
  await deleteDoc(doc(db, BILLING_COL, dispatchId));
};

// ─── GST / IRP API Settings ──────────────────────────────────────────────────
export const subscribeGstApiConfig = (
  callback: (cfg: GstApiConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, SETTINGS_COL, GST_API_DOC),
    (snap) => {
      if (!snap.exists()) {
        callback({ ...DEFAULT_GST_API_CONFIG });
        return;
      }
      callback({ ...DEFAULT_GST_API_CONFIG, ...(snap.data() as Partial<GstApiConfig>) });
    },
    (err) => {
      console.warn('GST API config subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const saveGstApiConfig = async (cfg: GstApiConfig): Promise<void> => {
  await setDoc(
    doc(db, SETTINGS_COL, GST_API_DOC),
    { ...cfg, updatedAt: serverTimestamp() },
    { merge: true }
  );
};

/**
 * Builds the NIC e-Invoice JSON v1.03 payload ready for GSP / IRP API submission.
 */
export const buildNicEInvoicePayload = (
  billing: DispatchBillingFormData,
  taxSettings: TaxIssueSettings
) => {
  const dd = billing.invoiceDate ? billing.invoiceDate.split('-').reverse().join('/') : '';
  const gstRate = billing.isInterstate
    ? billing.igstRate
    : round2((billing.cgstRate || 0) + (billing.sgstRate || 0));

  return {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: 'B2B',
      RegRev: 'N',
      IgstOnIntra: 'N',
    },
    DocDtls: {
      Typ: 'INV',
      No: billing.invoiceNo,
      Dt: dd,
    },
    SellerDtls: {
      Gstin: taxSettings.gstin,
      LglNm: taxSettings.companyName,
      Addr1: taxSettings.addressLine1,
      Addr2: taxSettings.addressLine2,
      Loc: taxSettings.cityState,
      Pin: Number(String(taxSettings.pinCode).replace(/\D/g, '')) || 600001,
      Stcd: taxSettings.gstStateCode || '33',
      Ph: taxSettings.officialPhone,
      Em: taxSettings.billingEmail,
    },
    BuyerDtls: {
      Gstin: billing.buyer.gstin || 'URP',
      LglNm: billing.buyer.name,
      Pos: billing.buyer.stateCode || taxSettings.gstStateCode || '33',
      Addr1: billing.buyer.address || '—',
      Loc: billing.destination || billing.buyer.stateName || 'India',
      Pin: 600001,
      Stcd: billing.buyer.stateCode || taxSettings.gstStateCode || '33',
    },
    ItemList: [
      {
        SlNo: '1',
        PrdDesc: billing.description,
        IsServc: 'N',
        HsnCd: billing.hsnSac,
        Qty: billing.quantityKg,
        Unit: billing.unit || 'KGS',
        UnitPrice: billing.ratePerKg,
        TotAmt: billing.taxableValue,
        AssAmt: billing.taxableValue,
        GstRt: gstRate,
        IgstAmt: billing.igstAmount,
        CgstAmt: billing.cgstAmount,
        SgstAmt: billing.sgstAmount,
        TotItemVal: billing.totalAmount,
      },
    ],
    ValDtls: {
      AssVal: billing.taxableValue,
      CgstVal: billing.cgstAmount,
      SgstVal: billing.sgstAmount,
      IgstVal: billing.igstAmount,
      RndOffAmt: billing.roundOff,
      TotInvVal: billing.totalAmount,
    },
    EwbDtls: billing.vehicleNumber
      ? {
          TransId: billing.transporterId || undefined,
          TransName: billing.transporterName || undefined,
          Distance: Number(billing.approxDistanceKm) || 0,
          TransMode: '1',
          VehNo: billing.vehicleNumber,
          VehType: 'R',
        }
      : undefined,
  };
};

/**
 * Triggers GSP / IRP API when credentials + endpoint are configured.
 * Leaves clean hook for Cloud Function / GSP proxy connectivity.
 */
export const callGstApiGateway = async (
  mode: 'EINVOICE' | 'EWAYBILL',
  billing: DispatchBillingFormData,
  taxSettings: TaxIssueSettings,
  gstConfig: GstApiConfig
): Promise<{
  ok: boolean;
  message: string;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  signedQRCode?: string;
  ewbNo?: string;
  ewbGeneratedDate?: string;
  ewbValidUpto?: string;
}> => {
  const endpoint =
    mode === 'EINVOICE'
      ? gstConfig.eInvoiceEndpoint.trim() ||
        import.meta.env.VITE_GST_E_INVOICE_ENDPOINT ||
        'https://zion-metals-erp.vercel.app/api/generateEInvoice'
      : gstConfig.ewayBillEndpoint.trim() ||
        import.meta.env.VITE_GST_E_WAY_BILL_ENDPOINT ||
        'https://zion-metals-erp.vercel.app/api/generateEWayBill';

  const payload = buildNicEInvoicePayload(billing, taxSettings);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-GSP-Provider': gstConfig.provider,
      'X-Environment': gstConfig.environment,
      'X-GSTIN': gstConfig.gstin || taxSettings.gstin,
      'X-Client-Id': gstConfig.clientId,
      'X-Client-Secret': gstConfig.clientSecret,
      'X-API-Username': gstConfig.apiUsername,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GST Gateway returned ${res.status}: ${errText || res.statusText}`);
  }

  const data = await res.json();
  return {
    ok: true,
    message: `${mode === 'EINVOICE' ? 'e-Invoice IRN' : 'e-Way Bill'} generated from GST Portal.`,
    irn: data.Irn || data.irn,
    ackNo: data.AckNo ? String(data.AckNo) : data.ackNo,
    ackDate: data.AckDt || data.ackDate,
    signedQRCode: data.SignedQRCode || data.signedQRCode,
    ewbNo: data.EwbNo ? String(data.EwbNo) : data.ewbNo,
    ewbGeneratedDate: data.EwbDt || data.ewbGeneratedDate,
    ewbValidUpto: data.EwbValidTill || data.ewbValidUpto,
  };
};

export const cancelGstEInvoice = async (
  irn: string,
  billingId?: string,
  cnlRsn = '1',
  cnlRem = 'Cancelled from Zion Metals ERP'
): Promise<{ ok: boolean; message: string }> => {
  const endpoint =
    import.meta.env.VITE_GST_CANCEL_E_INVOICE_ENDPOINT ||
    'https://zion-metals-erp.vercel.app/api/cancelEInvoice';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ irn, cnlRsn, cnlRem }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cancel e-Invoice failed (${res.status}): ${errText || res.statusText}`);
  }

  if (billingId) {
    await updateDoc(doc(db, BILLING_COL, billingId), {
      irn: '',
      ackNo: '',
      ackDate: '',
      signedQRCode: '',
      updatedAt: serverTimestamp(),
    });
  }

  return { ok: true, message: 'e-Invoice IRN cancelled successfully.' };
};
