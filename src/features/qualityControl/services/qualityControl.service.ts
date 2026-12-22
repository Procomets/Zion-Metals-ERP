import {
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  where,
  addDoc,
  limit,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type {
  QualityControlEntry,
  CreateQCEntryInput,
} from '../types/qualityControl.types';

const QC_COL = 'qualityControl';

// ─── Fetch all QC entries ─────────────────────────────────────────────────────
export const fetchQualityControlEntries = async (): Promise<QualityControlEntry[]> => {
  const q = query(collection(db, QC_COL), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  } as QualityControlEntry));
};

// ─── Update QC Entry ──────────────────────────────────────────────────────────
export const updateQualityControl = async (id: string, updates: Partial<QualityControlEntry>) => {
  const qcRef = doc(db, QC_COL, id);
  await updateDoc(qcRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
};

// ─── Approve QC Entry ─────────────────────────────────────────────────────────
export const approveQualityControl = async (id: string, verifiedBy: string, remarks: string = '') => {
  const qcRef = doc(db, QC_COL, id);

  await updateDoc(qcRef, {
    verified: true,
    verifiedBy: verifiedBy,
    verifiedAt: serverTimestamp(),
    verificationRemarks: remarks,
    overallStatus: 'PASS',
    updatedAt: serverTimestamp(),
  });
};

// ─── Delete QC Entry ──────────────────────────────────────────────────────────
export const deleteQualityControlEntry = async (id: string) => {
  await deleteDoc(doc(db, QC_COL, id));
};

// ─── Submit or re-submit QC Entry directly from Quality Control Queue ─────────
export const submitQualityControlEntry = async (
  input: CreateQCEntryInput & { existingQcId?: string }
): Promise<string> => {
  const heatNo = input.heatNo.trim();
  let finishedGoodsId = '';
  if (heatNo) {
    try {
      const fgSnap = await getDocs(
        query(collection(db, 'finishedGoods'), where('heatNo', '==', heatNo), limit(1))
      );
      if (!fgSnap.empty) finishedGoodsId = fgSnap.docs[0].id;
    } catch (err) {
      console.warn('Could not resolve finishedGoodsId:', err);
    }
  }

  const qcPayload = {
    qualityControlId: 'AUTO_GENERATED',
    ...(input.productionId ? { productionId: input.productionId } : {}),
    heatNo,
    productionLedgerId: input.productionLedgerId,
    finishedGoodsId,
    date: input.date,
    alloyType: input.alloyType.trim(),
    furnaceNo: input.furnaceNo.trim().toUpperCase(),
    operatorName: input.operatorName.trim(),
    supervisorName: input.supervisorName.trim(),
    shiftStartTime: input.shiftStartTime.trim(),
    shiftStartPeriod: input.shiftStartPeriod,
    shiftEndTime: input.shiftEndTime.trim(),
    shiftEndPeriod: input.shiftEndPeriod,
    elements: input.elements,
    overallStatus: input.overallStatus,
    supervisorSubmitted: true,
    supervisorSubmittedAt: serverTimestamp(),
    verified: false,
    verifiedBy: '',
    verificationRemarks: '',
    updatedAt: serverTimestamp(),
  };

  if (input.existingQcId) {
    await updateDoc(doc(db, QC_COL, input.existingQcId), qcPayload);
    return input.existingQcId;
  }

  const existingSnap = await getDocs(
    query(collection(db, QC_COL), where('heatNo', '==', heatNo), limit(1))
  );
  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    await updateDoc(doc(db, QC_COL, existingDoc.id), qcPayload);
    return existingDoc.id;
  }

  const createdRef = await addDoc(collection(db, QC_COL), {
    ...qcPayload,
    createdAt: serverTimestamp(),
  });
  return createdRef.id;
};
