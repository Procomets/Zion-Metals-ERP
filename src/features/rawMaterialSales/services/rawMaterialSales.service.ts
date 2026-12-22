import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import { adjustInventoryStock } from '../../warehouse/services/warehouse.service';
import { getFinancialYear } from '../../invoiceDc/services/invoiceDc.service';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import type { DispatchBillingFormData } from '../../invoiceDc/types/invoiceDc.types';
import type {
  RawMaterialSaleEntry,
  RawMaterialSaleFormData,
  RawMaterialSaleItem,
} from '../types/rawMaterialSales.types';

const COL = 'rawMaterialSales';

const round2 = (n: number): number => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const computeRawMaterialSaleTotals = (form: RawMaterialSaleFormData) => {
  const computedItems: RawMaterialSaleItem[] = (form.items || []).map((it) => {
    const qty = Number(it.quantity) || 0;
    const rate = Number(it.sellingPricePerUnit) || 0;
    return {
      materialDocId: it.materialDocId,
      materialId: it.materialId,
      materialCode: it.materialCode,
      materialName: it.materialName,
      hsnSacCode: it.hsnSacCode,
      unit: it.unit || 'Kg',
      availableQtyAtSale: it.availableQty,
      quantity: qty,
      sellingPricePerUnit: rate,
      amount: round2(qty * rate),
    };
  });

  const totalQuantity = round2(computedItems.reduce((s, i) => s + i.quantity, 0));
  const taxableValue = round2(computedItems.reduce((s, i) => s + i.amount, 0));

  const cgstAmount = form.isInterstate ? 0 : round2((taxableValue * (Number(form.cgstRate) || 0)) / 100);
  const sgstAmount = form.isInterstate ? 0 : round2((taxableValue * (Number(form.sgstRate) || 0)) / 100);
  const igstAmount = form.isInterstate ? round2((taxableValue * (Number(form.igstRate) || 0)) / 100) : 0;

  const gross = round2(taxableValue + cgstAmount + sgstAmount + igstAmount);
  const totalAmount = Math.round(gross);
  const roundOff = round2(totalAmount - gross);

  return {
    computedItems,
    totalQuantity,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount,
  };
};

export const generateNextRawSaleNumber = (existing: RawMaterialSaleEntry[]): string => {
  const maxNum = existing.reduce((max, s) => {
    const n = parseInt((s.saleNumber || '').replace('RMS-', ''), 10);
    return isNaN(n) ? max : Math.max(max, n);
  }, 0);
  return `RMS-${String(maxNum + 1).padStart(4, '0')}`;
};

export const generateNextRawInvoiceOrDcNo = (
  existing: RawMaterialSaleEntry[],
  field: 'invoiceNo' | 'dcNo',
  prefixBase: string,
  date = new Date()
): string => {
  const fy = getFinancialYear(date);
  const prefix = `${prefixBase}/${fy}/`;
  let maxNum = 0;
  for (const item of existing) {
    const val = item[field] || '';
    if (val.startsWith(prefix)) {
      const n = parseInt(val.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
};

export const subscribeRawMaterialSales = (
  callback: (list: RawMaterialSaleEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const q = query(collection(db, COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as RawMaterialSaleEntry));
      callback(list);
    },
    (err) => {
      console.warn('Raw material sales subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const addRawMaterialSale = async (
  form: RawMaterialSaleFormData,
  existingSales: RawMaterialSaleEntry[],
  stockMap: Record<string, number>,
  userName: string
): Promise<string> => {
  const {
    computedItems,
    totalQuantity,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount,
  } = computeRawMaterialSaleTotals(form);

  if (computedItems.length === 0) throw new Error('Select at least one raw material.');

  // Verify live warehouse stock before deducting
  for (const item of computedItems) {
    const liveStock =
      stockMap[item.materialDocId] ??
      stockMap[item.materialId] ??
      stockMap[item.materialCode.toUpperCase()] ??
      0;
    if (item.quantity <= 0) {
      throw new Error(`Quantity for ${item.materialName} must be greater than 0.`);
    }
    if (item.quantity > liveStock) {
      throw new Error(
        `Insufficient stock for ${item.materialName}: Available ${liveStock} ${item.unit}, Requested ${item.quantity} ${item.unit}.`
      );
    }
    if (item.sellingPricePerUnit <= 0) {
      throw new Error(`Selling Price per unit is required for ${item.materialName}.`);
    }
  }

  const saleNumber = generateNextRawSaleNumber(existingSales);
  const invoiceNo = form.invoiceNo.trim() || generateNextRawInvoiceOrDcNo(existingSales, 'invoiceNo', 'ZM/RM');
  const dcNo = form.dcNo.trim() || generateNextRawInvoiceOrDcNo(existingSales, 'dcNo', 'DC/RM');

  const ref = await addDoc(collection(db, COL), {
    saleNumber,
    invoiceNo,
    dcNo,
    saleDate: form.saleDate,
    customerId: form.customerId,
    customerName: form.customerName,
    buyer: form.buyer,
    consignee: form.consignee,
    items: computedItems,
    totalQuantity,
    taxableValue,
    isInterstate: form.isInterstate,
    cgstRate: form.cgstRate,
    sgstRate: form.sgstRate,
    igstRate: form.igstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount,
    vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
    driverName: form.driverName.trim(),
    dispatchedThrough: form.dispatchedThrough.trim() || 'BY ROAD',
    destination: form.destination.trim(),
    modeOfPayment: form.modeOfPayment.trim() || 'IMMEDIATE',
    remarks: form.remarks.trim(),
    irn: form.irn.trim(),
    ackNo: form.ackNo.trim(),
    ackDate: form.ackDate.trim(),
    ewbNo: form.ewbNo.trim(),
    approxDistanceKm: form.approxDistanceKm.trim(),
    createdBy: userName,
    createdAt: serverTimestamp(),
    updatedBy: userName,
    updatedAt: serverTimestamp(),
  });

  // Deduct sold quantity from Warehouse stock
  for (const item of computedItems) {
    await adjustInventoryStock(item.materialCode, -item.quantity, item.materialId || item.materialDocId);
  }

  return ref.id;
};

export const updateRawMaterialSale = async (
  id: string,
  form: RawMaterialSaleFormData,
  stockMap: Record<string, number>,
  userName: string
): Promise<void> => {
  const ref = doc(db, COL, id);
  const oldSnap = await getDoc(ref);
  if (!oldSnap.exists()) throw new Error('Raw material sale record not found.');
  const oldData = oldSnap.data() as RawMaterialSaleEntry;

  const {
    computedItems,
    totalQuantity,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount,
  } = computeRawMaterialSaleTotals(form);

  const oldQtyByCode: Record<string, { qty: number; id: string }> = {};
  (oldData.items || []).forEach((it) => {
    const k = it.materialCode.toUpperCase();
    oldQtyByCode[k] = {
      qty: (oldQtyByCode[k]?.qty || 0) + (Number(it.quantity) || 0),
      id: it.materialId || it.materialDocId,
    };
  });

  const newQtyByCode: Record<string, { qty: number; item: RawMaterialSaleItem }> = {};
  computedItems.forEach((it) => {
    const k = it.materialCode.toUpperCase();
    newQtyByCode[k] = {
      qty: (newQtyByCode[k]?.qty || 0) + it.quantity,
      item: it,
    };
  });

  // Validate net increases against current warehouse stock
  for (const [code, entry] of Object.entries(newQtyByCode)) {
    const oldQty = oldQtyByCode[code]?.qty || 0;
    const netIncrease = entry.qty - oldQty;
    if (netIncrease > 0) {
      const liveStock =
        stockMap[entry.item.materialDocId] ??
        stockMap[entry.item.materialId] ??
        stockMap[code] ??
        0;
      if (netIncrease > liveStock) {
        throw new Error(
          `Insufficient warehouse stock for ${entry.item.materialName} (additional ${netIncrease} ${entry.item.unit} needed, only ${liveStock} available).`
        );
      }
    }
  }

  await updateDoc(ref, {
    invoiceNo: form.invoiceNo.trim(),
    dcNo: form.dcNo.trim(),
    saleDate: form.saleDate,
    customerId: form.customerId,
    customerName: form.customerName,
    buyer: form.buyer,
    consignee: form.consignee,
    items: computedItems,
    totalQuantity,
    taxableValue,
    isInterstate: form.isInterstate,
    cgstRate: form.cgstRate,
    sgstRate: form.sgstRate,
    igstRate: form.igstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalAmount,
    vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
    driverName: form.driverName.trim(),
    dispatchedThrough: form.dispatchedThrough.trim() || 'BY ROAD',
    destination: form.destination.trim(),
    modeOfPayment: form.modeOfPayment.trim() || 'IMMEDIATE',
    remarks: form.remarks.trim(),
    irn: form.irn.trim(),
    ackNo: form.ackNo.trim(),
    ackDate: form.ackDate.trim(),
    ewbNo: form.ewbNo.trim(),
    approxDistanceKm: form.approxDistanceKm.trim(),
    updatedBy: userName,
    updatedAt: serverTimestamp(),
  });

  // Apply stock deltas (old - new: if sold less, restore; if sold more, deduct)
  const allCodes = Array.from(new Set([...Object.keys(oldQtyByCode), ...Object.keys(newQtyByCode)]));
  for (const code of allCodes) {
    const oldQty = oldQtyByCode[code]?.qty || 0;
    const newQty = newQtyByCode[code]?.qty || 0;
    const delta = oldQty - newQty;
    if (delta !== 0) {
      const matId = newQtyByCode[code]?.item.materialId || oldQtyByCode[code]?.id;
      await adjustInventoryStock(code, delta, matId);
    }
  }
};

export const deleteRawMaterialSale = async (sale: RawMaterialSaleEntry): Promise<void> => {
  // Restore sold inventory back to Warehouse
  for (const item of sale.items || []) {
    if (item.materialCode && item.quantity > 0) {
      await adjustInventoryStock(
        item.materialCode,
        +item.quantity,
        item.materialId || item.materialDocId
      );
    }
  }
  await deleteDoc(doc(db, COL, sale.id));
};

/**
 * Converts a RawMaterialSaleEntry into the standard Tally/GST billing PDF payload
 * so Normal Tax Invoice, e-Invoice, e-Way Bill, and Delivery Note PDFs work identically.
 */
export const rawMaterialSaleToBillingForm = (
  sale: RawMaterialSaleEntry,
  taxSettings: TaxIssueSettings
): DispatchBillingFormData => {
  const firstItem = sale.items?.[0];
  const combinedDesc =
    sale.items.length > 1
      ? sale.items.map((i) => `${i.materialName} (${i.materialCode}) - ${i.quantity} ${i.unit}`).join(', ')
      : firstItem
      ? `${firstItem.materialName.toUpperCase()} (${firstItem.materialCode})`
      : 'RAW MATERIAL';

  const avgRate = sale.totalQuantity > 0 ? round2(sale.taxableValue / sale.totalQuantity) : 0;

  return {
    dispatchId: sale.id,
    dispatchNumber: sale.saleNumber,
    dispatchDateStr: sale.saleDate,
    invoiceNo: sale.invoiceNo,
    invoiceDate: sale.saleDate,
    dcNo: sale.dcNo,
    dcDate: sale.saleDate,
    referenceNoDate: sale.saleNumber,
    buyersOrderNo: '',
    buyersOrderDate: '',
    dispatchDocNo: sale.saleNumber,
    dispatchedThrough: sale.dispatchedThrough || 'BY ROAD',
    destination: sale.destination || '',
    billOfLadingNo: '',
    modeOfPayment: sale.modeOfPayment || 'IMMEDIATE',
    otherReferences: '',
    deliveryNoteDate: sale.saleDate,
    dcTerms: sale.remarks || '',

    consignee: sale.consignee,
    buyer: sale.buyer,

    alloyType: firstItem?.materialCode || 'RAW',
    description: combinedDesc,
    hsnSac: firstItem?.hsnSacCode || taxSettings.defaultHsnSac || '76020010',
    quantityKg: sale.totalQuantity,
    pieces: sale.items.length,
    ratePerKg: sale.items.length === 1 ? firstItem?.sellingPricePerUnit || 0 : avgRate,
    unit: (firstItem?.unit || 'KGS').toUpperCase(),
    lineItems: (sale.items || []).map((i) => ({
      description: `${i.materialName.toUpperCase()} (${i.materialCode})`,
      hsnSac: i.hsnSacCode || taxSettings.defaultHsnSac || '76020010',
      quantity: i.quantity,
      rate: i.sellingPricePerUnit,
      unit: (i.unit || 'KGS').toUpperCase(),
      amount: i.amount,
    })),
    taxableValue: sale.taxableValue,
    isInterstate: sale.isInterstate,
    cgstRate: sale.cgstRate,
    sgstRate: sale.sgstRate,
    igstRate: sale.igstRate,
    cgstAmount: sale.cgstAmount,
    sgstAmount: sale.sgstAmount,
    igstAmount: sale.igstAmount,
    roundOff: sale.roundOff,
    totalAmount: sale.totalAmount,
    dcShowRate: true,
    dcTaxNil: true,

    vehicleNumber: sale.vehicleNumber || '',
    driverName: sale.driverName || '',

    irn: sale.irn || '',
    ackNo: sale.ackNo || '',
    ackDate: sale.ackDate || '',
    signedQRCode: '',
    eInvoiceStatus: sale.irn ? 'Generated' : 'Not Generated',

    ewbNo: sale.ewbNo || '',
    ewbGeneratedDate: '',
    ewbValidUpto: '',
    supplyType: 'Outward-Supply',
    transactionType: 'Regular',
    transportMode: '1 - Road',
    approxDistanceKm: sale.approxDistanceKm || '',
    transporterId: '',
    transporterName: '',
    cewbNo: '',
    ewayBillStatus: sale.ewbNo ? 'Generated' : 'Not Generated',
  };
};
