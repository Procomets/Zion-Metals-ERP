import {
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  where,
  addDoc,
  onSnapshot,
  limit,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type {
  QualityControlEntry,
  QCNotification,
  CreateQCEntryInput,
} from '../types/qualityControl.types';

const QC_COL = 'qualityControl';
const NOTIF_COL = 'notifications';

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
  
  // Fetch QC details for notification
  const qcSnap = await getDoc(qcRef);
  let heatNo = '';
  let alloyType = '';
  let productionLedgerId = '';
  if (qcSnap.exists()) {
    const data = qcSnap.data();
    heatNo = data.heatNo || '';
    alloyType = data.alloyType || '';
    productionLedgerId = data.productionLedgerId || '';
  }

  // Fallback: If productionLedgerId is missing, try to find it by heatNo
  if (!productionLedgerId && heatNo) {
    try {
      const prodQ = query(
        collection(db, 'productionLedger'),
        where('heatNo', '==', heatNo)
      );
      const prodSnap = await getDocs(prodQ);
      if (!prodSnap.empty) {
        productionLedgerId = prodSnap.docs[0].id;
      }
    } catch (e) {
      console.warn("Could not fetch productionLedgerId", e);
    }
  }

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

// ─── Deduplicate notifications by (type, normalized heatNo) ──────────────────
const deduplicateNotifications = (items: QCNotification[]): QCNotification[] => {
  const map = new Map<string, QCNotification>();
  for (const item of items) {
    const normHeat = (item.heatNo || '').trim().toLowerCase();
    const key = normHeat ? `${item.type}::${normHeat}` : item.id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else if (!existing.isRead && item.isRead) {
      // Prefer read/linked entry if duplicate exists
      map.set(key, item);
    }
  }
  return Array.from(map.values());
};

// ─── Subscribe to Action Notifications (qc_entry + cost_ledger, real-time) ────
export const subscribeActionNotifications = (
  callback: (notifications: QCNotification[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe => {
  const q = query(collection(db, NOTIF_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as QCNotification))
        .filter((n) => n.type === 'qc_entry' || n.type === 'cost_ledger');
      callback(deduplicateNotifications(items));
    },
    (err) => {
      console.error('Failed to subscribe to action notifications:', err);
      onError?.(err);
    },
  );
};

// ─── Subscribe to count of pending notifications (Awaiting QC Entry + Awaiting Cost Entry) ─
export const subscribePendingNotificationCount = (
  callback: (count: number) => void,
): Unsubscribe => {
  let notifs: QCNotification[] = [];
  let qcEntries: QualityControlEntry[] = [];
  let costHeatNos = new Set<string>();
  let costIds = new Set<string>();
  let notifsLoaded = false;
  let qcLoaded = false;
  let costLoaded = false;

  const emitCount = () => {
    if (!notifsLoaded || !qcLoaded || !costLoaded) return;
    const qcById = new Map<string, QualityControlEntry>();
    const qcByHeat = new Map<string, QualityControlEntry>();
    qcEntries.forEach((qc) => {
      qcById.set(qc.id, qc);
      const norm = (qc.heatNo || '').trim().toLowerCase();
      if (norm && !qcByHeat.has(norm)) {
        qcByHeat.set(norm, qc);
      }
    });

    const count = notifs.filter((n) => {
      const normHeat = (n.heatNo || '').trim().toLowerCase();
      if (n.type === 'qc_entry') {
        const linked =
          (n.referenceId ? qcById.get(n.referenceId) : undefined) ||
          (normHeat ? qcByHeat.get(normHeat) : undefined);
        return !(linked && linked.supervisorSubmitted);
      }
      if (n.type === 'cost_ledger') {
        const hasCost =
          (n.referenceId && costIds.has(n.referenceId)) ||
          (normHeat ? costHeatNos.has(normHeat) : false);
        return !hasCost;
      }
      return false;
    }).length;

    callback(count);
  };

  const unsubNotifs = onSnapshot(
    query(collection(db, NOTIF_COL)),
    (snap) => {
      const raw = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as QCNotification))
        .filter((n) => n.type === 'qc_entry' || n.type === 'cost_ledger');
      notifs = deduplicateNotifications(raw);
      notifsLoaded = true;
      emitCount();
    },
    (err) => {
      console.error('Failed to subscribe to notification count:', err);
    },
  );

  const unsubQC = onSnapshot(
    query(collection(db, QC_COL)),
    (snap) => {
      qcEntries = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      } as QualityControlEntry));
      qcLoaded = true;
      emitCount();
    },
    (err) => {
      console.error('Failed to subscribe to QC entries for count:', err);
    },
  );

  const unsubCost = onSnapshot(
    query(collection(db, 'costLedger')),
    (snap) => {
      const heats = new Set<string>();
      const ids = new Set<string>();
      snap.docs.forEach((d) => {
        ids.add(d.id);
        const h = d.data().heatNo;
        if (typeof h === 'string' && h.trim()) {
          heats.add(h.trim().toLowerCase());
        }
      });
      costHeatNos = heats;
      costIds = ids;
      costLoaded = true;
      emitCount();
    },
    (err) => {
      console.error('Failed to subscribe to costLedger for count:', err);
    },
  );

  return () => {
    unsubNotifs();
    unsubQC();
    unsubCost();
  };
};

// ─── Subscribe to QC Entry Notifications (real-time) ──────────────────────────
export const subscribeQCNotifications = (
  callback: (notifications: QCNotification[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe => {
  const q = query(collection(db, NOTIF_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as QCNotification))
        .filter((n) => n.type === 'qc_entry');
      callback(items);
    },
    (err) => {
      console.error('Failed to subscribe to QC notifications:', err);
      onError?.(err);
    },
  );
};

// ─── Fetch QC Entry Notifications ─────────────────────────────────────────────
export const fetchQCNotifications = async (): Promise<QCNotification[]> => {
  const q = query(collection(db, NOTIF_COL), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as QCNotification))
    .filter((n) => n.type === 'qc_entry');
};

// ─── Subscribe to count of notifications with status "Awaiting QC Entry" ──────
export const subscribeAwaitingQCEntryCount = (
  callback: (count: number) => void,
): Unsubscribe => {
  let notifs: QCNotification[] = [];
  let qcEntries: QualityControlEntry[] = [];
  let notifsLoaded = false;
  let qcLoaded = false;

  const emitCount = () => {
    if (!notifsLoaded || !qcLoaded) return;
    const byId = new Map<string, QualityControlEntry>();
    const byHeat = new Map<string, QualityControlEntry>();
    qcEntries.forEach((qc) => {
      byId.set(qc.id, qc);
      if (qc.heatNo && !byHeat.has(qc.heatNo)) {
        byHeat.set(qc.heatNo, qc);
      }
    });

    const count = notifs.filter((n) => {
      const linked =
        (n.referenceId ? byId.get(n.referenceId) : undefined) ||
        (n.heatNo ? byHeat.get(n.heatNo) : undefined);
      return !(linked && linked.supervisorSubmitted);
    }).length;

    callback(count);
  };

  const unsubNotifs = onSnapshot(
    query(collection(db, NOTIF_COL)),
    (snap) => {
      const raw = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as QCNotification))
        .filter((n) => n.type === 'qc_entry');
      notifs = deduplicateNotifications(raw);
      notifsLoaded = true;
      emitCount();
    },
    (err) => {
      console.error('Failed to subscribe to QC notification count:', err);
    },
  );

  const unsubQC = onSnapshot(
    query(collection(db, QC_COL)),
    (snap) => {
      qcEntries = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      } as QualityControlEntry));
      qcLoaded = true;
      emitCount();
    },
    (err) => {
      console.error('Failed to subscribe to QC entries for count:', err);
    },
  );

  return () => {
    unsubNotifs();
    unsubQC();
  };
};

// ─── Mark Notification Read / Unread ──────────────────────────────────────────
export const markQCNotificationRead = async (
  notificationId: string,
  isRead = true,
): Promise<void> => {
  await updateDoc(doc(db, NOTIF_COL, notificationId), { isRead });
};

// ─── Delete QC / Action Notification (also removes any duplicate docs for same type & heatNo) ─
export const deleteQCNotification = async (
  notificationOrId: string | Pick<QCNotification, 'id' | 'heatNo' | 'type'>,
): Promise<void> => {
  if (typeof notificationOrId === 'string') {
    await deleteDoc(doc(db, NOTIF_COL, notificationOrId));
    return;
  }

  const { id, heatNo, type } = notificationOrId;
  await deleteDoc(doc(db, NOTIF_COL, id));

  const normTargetHeat = (heatNo || '').trim().toLowerCase();
  if (normTargetHeat && type) {
    try {
      const dupSnap = await getDocs(
        query(collection(db, NOTIF_COL), where('type', '==', type)),
      );
      for (const d of dupSnap.docs) {
        if (d.id === id) continue;
        const docHeat = (d.data().heatNo || '').toString().trim().toLowerCase();
        if (docHeat === normTargetHeat) {
          await deleteDoc(doc(db, NOTIF_COL, d.id));
        }
      }
    } catch (err) {
      console.warn('Failed to clean up duplicate notifications on delete:', err);
    }
  }
};

// ─── Create Quality Control Entry for the First Time from Notification ────────
export const createQualityControlFromNotification = async (
  input: CreateQCEntryInput,
): Promise<string> => {
  const heatNo = input.heatNo.trim();

  // Resolve productionLedgerId if missing
  let productionLedgerId = input.productionLedgerId;
  if (!productionLedgerId && heatNo) {
    try {
      const prodQ = query(
        collection(db, 'productionLedger'),
        where('heatNo', '==', heatNo),
        limit(1),
      );
      const prodSnap = await getDocs(prodQ);
      if (!prodSnap.empty) {
        productionLedgerId = prodSnap.docs[0].id;
      }
    } catch (err) {
      console.warn('Could not resolve productionLedgerId:', err);
    }
  }

  // Resolve finishedGoodsId if a finishedGoods doc exists for this heat
  let finishedGoodsId = '';
  if (heatNo) {
    try {
      const fgQ = query(
        collection(db, 'finishedGoods'),
        where('heatNo', '==', heatNo),
        limit(1),
      );
      const fgSnap = await getDocs(fgQ);
      if (!fgSnap.empty) {
        finishedGoodsId = fgSnap.docs[0].id;
      }
    } catch (err) {
      console.warn('Could not resolve finishedGoodsId:', err);
    }
  }

  // Prevent duplicate QC records for the same heat
  let qcDocId: string;
  const existingQ = query(
    collection(db, QC_COL),
    where('heatNo', '==', heatNo),
    limit(1),
  );
  const existingSnap = await getDocs(existingQ);

  const qcPayload = {
    qualityControlId: 'AUTO_GENERATED',
    ...(input.productionId ? { productionId: input.productionId } : {}),
    heatNo,
    productionLedgerId,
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

  if (!existingSnap.empty) {
    const existingDoc = existingSnap.docs[0];
    const existingData = existingDoc.data();
    if (existingData.supervisorSubmitted) {
      throw new Error(`Quality Control values have already been submitted for Heat No ${heatNo}.`);
    }
    await updateDoc(doc(db, QC_COL, existingDoc.id), qcPayload);
    qcDocId = existingDoc.id;
  } else {
    const createdRef = await addDoc(collection(db, QC_COL), {
      ...qcPayload,
      createdAt: serverTimestamp(),
    });
    qcDocId = createdRef.id;
  }

  // Mark notification if provided
  if (input.notificationId) {
    try {
      await updateDoc(doc(db, NOTIF_COL, input.notificationId), {
        isRead: true,
        referenceId: qcDocId,
      });

      const relatedQ = query(
        collection(db, NOTIF_COL),
        where('heatNo', '==', heatNo),
        where('type', '==', 'qc_entry'),
      );
      const relatedSnap = await getDocs(relatedQ);
      for (const d of relatedSnap.docs) {
        if (d.id !== input.notificationId && d.data().isRead !== true) {
          await updateDoc(doc(db, NOTIF_COL, d.id), {
            isRead: true,
            referenceId: qcDocId,
          });
        }
      }
    } catch (err) {
      console.error('Failed to update notifications after QC entry creation:', err);
    }
  }

  return qcDocId;
};

// ─── Submit or re-submit QC Entry directly from Quality Control Queue ─────────
export const submitQualityControlEntry = async (
  input: Omit<CreateQCEntryInput, 'notificationId'> & { existingQcId?: string }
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
