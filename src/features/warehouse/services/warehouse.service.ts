import {
  collection,
  getDocs,
  getDoc,
  query,
  orderBy,
  doc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  Timestamp,
  setDoc,
  where,
  onSnapshot,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type { InventoryItem, MaterialReceipt } from '../types/warehouse.types';

const INVENTORY_COL = 'inventory';
const RECEIPTS_COL = 'materialReceipts';
const MATERIAL_MASTER_COL = 'materialMaster';

// ─── Fetch all inventory items ────────────────────────────────────────────────
export const fetchInventory = async (): Promise<InventoryItem[]> => {
  // 1. Fetch active materials that should be shown in the warehouse
  const matQuery = query(collection(db, MATERIAL_MASTER_COL), orderBy('materialId', 'asc'));
  const matSnap = await getDocs(matQuery);
  const activeMaterials = matSnap.docs
    .map(d => ({ id: d.id, ...d.data() } as any))
    .filter(m => m.status === 'Active' && m.showInWarehouse === true);

  // 2. Fetch current inventory records
  const q = query(collection(db, INVENTORY_COL), orderBy('materialCode', 'asc'));
  const snap = await getDocs(q);
  const inventoryDocs = snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as InventoryItem[];

  // 3. Merge active materials into inventory
  const mergedInventory: InventoryItem[] = activeMaterials.map((m) => {
    const matchedInv = inventoryDocs.find(
      (inv) =>
        inv.materialId === m.id ||
        inv.materialId === m.materialId ||
        inv.materialCode?.toUpperCase() === m.materialCode?.toUpperCase()
    );

    if (matchedInv) {
      return {
        ...matchedInv,
        materialCode: m.materialCode,
        materialName: m.materialName,
        minimumStockKg: m.minimumStockKg,
        efficiencyPercentage: m.efficiencyPercentage ?? matchedInv.efficiencyPercentage,
      } as InventoryItem;
    } else {
      // Synthesize a new inventory item using Master Controller's initial available qty if set
      const now = Timestamp.now();
      const initialStock = Number(m.currentAvailableQty ?? 0);
      const minStock = Number(m.minimumStockKg) || 0;
      return {
        id: m.id, // Use the material master's Firebase document ID
        materialId: m.materialId || m.id,
        materialCode: m.materialCode,
        materialName: m.materialName,
        currentStockKg: initialStock,
        minimumStockKg: minStock,
        averageCost: 0,
        efficiencyPercentage: m.efficiencyPercentage,
        status: computeStockStatus(initialStock, minStock),
        lastReceiptDate: null,
        createdAt: m.createdAt || now,
        updatedAt: m.updatedAt || now,
      } as InventoryItem;
    }
  });

  // 4. Sort the merged list alphabetically by materialCode
  mergedInventory.sort((a, b) => (a.materialCode || '').localeCompare(b.materialCode || ''));

  return mergedInventory;
};

// ─── Fetch all material receipts ──────────────────────────────────────────────
export const fetchMaterialReceipts = async (): Promise<MaterialReceipt[]> => {
  const q = query(collection(db, RECEIPTS_COL), orderBy('dateReceived', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      materials: Array.isArray(data.materials) ? data.materials : [],
      totalReceivedWeightKg: data.totalReceivedKg ?? data.totalReceivedWeightKg ?? 0,
      totalReturnedWeightKg: data.totalReturnedKg ?? data.totalReturnedWeightKg ?? 0,
      totalNetIntakeWeightKg: data.netIntakeKg ?? data.totalNetIntakeWeightKg ?? 0,
    } as MaterialReceipt;
  });
};

// ─── Add a material receipt ───────────────────────────────────────────────────
export const addMaterialReceipt = async (
  receipt: Omit<MaterialReceipt, 'id' | 'receiptNumber' | 'createdAt' | 'updatedAt' | 'dateReceived'>
): Promise<void> => {
  const now = Timestamp.now();
  const receiptNumber = `REC-${Math.floor(100000 + Math.random() * 900000)}`;

  // Adjust stock for all new materials in the receipt
  if (receipt.materials) {
    for (const m of receipt.materials) {
      if (m.materialCode && m.netIntakeWeightKg) {
        await adjustInventoryStock(m.materialCode, m.netIntakeWeightKg);
      }
    }
  }

  await addDoc(collection(db, RECEIPTS_COL), {
    ...receipt,
    receiptNumber,
    dateReceived: now,
    createdAt: now,
    updatedAt: now,
  });
};

// ─── Update inventory item (admin override) ───────────────────────────────────
export const updateInventoryItem = async (
  id: string,
  updates: Partial<Pick<InventoryItem, 'minimumStockKg' | 'currentStockKg' | 'averageCost'>>
): Promise<void> => {
  const ref = doc(db, INVENTORY_COL, id);
  const existing = await getDoc(ref);
  await updateDoc(ref, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
  if (updates.currentStockKg !== undefined && existing.exists()) {
    const data = existing.data();
    await syncMasterAvailableQty(
      String(data.materialCode || ''),
      Number(updates.currentStockKg) || 0,
      typeof data.materialId === 'string' ? data.materialId : id
    );
  }
};

// ─── Update a material receipt ────────────────────────────────────────────────
export const updateMaterialReceipt = async (
  id: string,
  updates: Partial<MaterialReceipt>
): Promise<void> => {
  const receiptRef = doc(db, RECEIPTS_COL, id);
  const oldSnap = await getDoc(receiptRef);
  
  if (!oldSnap.exists()) {
    throw new Error('Receipt not found');
  }

  const oldData = oldSnap.data() as MaterialReceipt;
  
  // Calculate inventory adjustments if materials changed
  if (updates.materials) {
    const oldMaterials = oldData.materials || [];
    const newMaterials = updates.materials;

    // Create a map of old net intakes by materialCode
    const oldIntakes: Record<string, number> = {};
    for (const m of oldMaterials) {
      if (!m.materialCode) continue;
      oldIntakes[m.materialCode] = (oldIntakes[m.materialCode] || 0) + (m.netIntakeWeightKg || 0);
    }

    // Create a map of new net intakes by materialCode
    const newIntakes: Record<string, number> = {};
    for (const m of newMaterials) {
      if (!m.materialCode) continue;
      newIntakes[m.materialCode] = (newIntakes[m.materialCode] || 0) + (m.netIntakeWeightKg || 0);
    }

    // Combine all unique material codes
    const allCodes = Array.from(new Set([...Object.keys(oldIntakes), ...Object.keys(newIntakes)]));

    // Adjust inventory for the differences
    for (const code of allCodes) {
      const oldQty = oldIntakes[code] || 0;
      const newQty = newIntakes[code] || 0;
      const diff = newQty - oldQty;
      
      if (diff !== 0) {
        await adjustInventoryStock(code, diff);
      }
    }
  }

  // Update the receipt document
  await updateDoc(receiptRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
};

// ─── Delete a material receipt ────────────────────────────────────────────────
export const deleteMaterialReceipt = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, RECEIPTS_COL, id));
};

const computeStockStatus = (current: number, minimum: number) => {
  if (current <= 0) return 'Out Of Stock';
  if (current < minimum * 0.5) return 'Critical Stock';
  if (current < minimum) return 'Low Stock';
  return 'Healthy';
};

// ─── Sync Material Master's currentAvailableQty with Warehouse stock ───────────
const syncMasterAvailableQty = async (
  materialCode: string,
  newStock: number,
  materialId?: string
): Promise<void> => {
  try {
    const normCode = (materialCode || '').trim().toUpperCase();
    if (!normCode && !materialId) return;

    const mmSnap = await getDocs(collection(db, MATERIAL_MASTER_COL));
    const mmDoc = mmSnap.docs.find((d) => {
      const data = d.data();
      return (
        (materialId && (d.id === materialId || data.materialId === materialId)) ||
        (normCode &&
          typeof data.materialCode === 'string' &&
          data.materialCode.trim().toUpperCase() === normCode)
      );
    });

    if (mmDoc) {
      await updateDoc(mmDoc.ref, {
        currentAvailableQty: newStock,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not sync currentAvailableQty to materialMaster:', err);
  }
};

// ─── Set Warehouse stock & metadata from Master Controller ─────────────────────
export const setWarehouseStockForMaterial = async (params: {
  materialDocId: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  minimumStockKg: number;
  efficiencyPercentage: number;
  currentStockKg?: number;
}): Promise<void> => {
  const normCode = (params.materialCode || '').trim().toUpperCase();
  const allInvSnap = await getDocs(collection(db, INVENTORY_COL));
  const matchedDoc = allInvSnap.docs.find((d) => {
    const data = d.data();
    return (
      d.id === params.materialDocId ||
      (params.materialId && (d.id === params.materialId || data.materialId === params.materialId)) ||
      (normCode &&
        typeof data.materialCode === 'string' &&
        data.materialCode.trim().toUpperCase() === normCode)
    );
  });

  if (matchedDoc) {
    const invData = matchedDoc.data();
    const resolvedStock =
      params.currentStockKg !== undefined
        ? Math.max(0, Number(params.currentStockKg) || 0)
        : Number(invData.currentStockKg) || 0;
    const minStock = Number(params.minimumStockKg) || 0;

    await updateDoc(matchedDoc.ref, {
      materialId: params.materialId || invData.materialId || params.materialDocId,
      materialCode: normCode || params.materialCode,
      materialName: params.materialName,
      minimumStockKg: minStock,
      efficiencyPercentage: Number(params.efficiencyPercentage) || 0,
      currentStockKg: resolvedStock,
      status: computeStockStatus(resolvedStock, minStock),
      updatedAt: serverTimestamp(),
    });
  } else {
    const stock = Math.max(0, Number(params.currentStockKg ?? 0) || 0);
    const minStock = Number(params.minimumStockKg) || 0;
    await setDoc(doc(db, INVENTORY_COL, params.materialDocId), {
      materialId: params.materialId || params.materialDocId,
      materialCode: normCode || params.materialCode,
      materialName: params.materialName,
      currentStockKg: stock,
      minimumStockKg: minStock,
      averageCost: 0,
      efficiencyPercentage: Number(params.efficiencyPercentage) || 0,
      status: computeStockStatus(stock, minStock),
      lastReceiptDate: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
};

// ─── Subscribe to live warehouse stock map ────────────────────────────────────
export const subscribeWarehouseStockMap = (
  callback: (stockMap: Record<string, number>) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  return onSnapshot(
    collection(db, INVENTORY_COL),
    (snap) => {
      const map: Record<string, number> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        const stock = Number(data.currentStockKg) || 0;
        map[d.id] = stock;
        if (typeof data.materialId === 'string' && data.materialId) {
          map[data.materialId] = stock;
        }
        if (typeof data.materialCode === 'string' && data.materialCode) {
          map[data.materialCode.trim().toUpperCase()] = stock;
        }
      });
      callback(map);
    },
    (error) => {
      console.warn('Warehouse stock subscription error:', error.message);
      onError?.(error);
    }
  );
};

// ─── Fetch warehouse stock map (keyed by materialId and uppercase materialCode) ─
export const fetchWarehouseStockMap = async (): Promise<Record<string, number>> => {
  const [invSnap, mmSnap] = await Promise.all([
    getDocs(collection(db, INVENTORY_COL)),
    getDocs(collection(db, MATERIAL_MASTER_COL)),
  ]);
  const map: Record<string, number> = {};

  // Seed fallback from materialMaster for materials without an inventory document yet
  mmSnap.docs.forEach((d) => {
    const data = d.data();
    const stock = Number(data.currentAvailableQty) || 0;
    map[d.id] = stock;
    if (typeof data.materialId === 'string' && data.materialId) {
      map[data.materialId] = stock;
    }
    if (typeof data.materialCode === 'string' && data.materialCode) {
      map[data.materialCode.trim().toUpperCase()] = stock;
    }
  });

  // Authoritative Warehouse inventory values overwrite fallbacks
  invSnap.docs.forEach((d) => {
    const data = d.data();
    const stock = Number(data.currentStockKg) || 0;
    map[d.id] = stock;
    if (typeof data.materialId === 'string' && data.materialId) {
      map[data.materialId] = stock;
    }
    if (typeof data.materialCode === 'string' && data.materialCode) {
      map[data.materialCode.trim().toUpperCase()] = stock;
    }
  });
  return map;
};

// ─── Adjust inventory stock for a given material code ──────────────────────────
export const adjustInventoryStock = async (
  materialCode: string,
  changeKg: number,
  materialId?: string
): Promise<void> => {
  const normCode = (materialCode || '').trim().toUpperCase();
  if ((!normCode && !materialId) || changeKg === 0) return;

  let matchedDoc = null as null | { ref: DocumentReference; data: () => Record<string, unknown> };

  if (normCode) {
    const q = query(
      collection(db, INVENTORY_COL),
      where('materialCode', '==', normCode)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      matchedDoc = snap.docs[0];
    }
  }

  // Fallback scan by materialId or case-insensitive trimmed materialCode
  if (!matchedDoc) {
    const allInvSnap = await getDocs(collection(db, INVENTORY_COL));
    matchedDoc =
      allInvSnap.docs.find((d) => {
        const data = d.data();
        return (
          (materialId && (d.id === materialId || data.materialId === materialId)) ||
          (normCode &&
            typeof data.materialCode === 'string' &&
            data.materialCode.trim().toUpperCase() === normCode)
        );
      }) || null;
  }

  if (matchedDoc) {
    const invData = matchedDoc.data();
    const currentStock = Number(invData.currentStockKg) || 0;
    const minStock = Number(invData.minimumStockKg) || 0;
    const newStock = Math.max(0, Number((currentStock + changeKg).toFixed(4)));
    await updateDoc(matchedDoc.ref, {
      currentStockKg: newStock,
      status: computeStockStatus(newStock, minStock),
      updatedAt: serverTimestamp(),
    });
    await syncMasterAvailableQty(
      normCode || String(invData.materialCode || ''),
      newStock,
      materialId || (typeof invData.materialId === 'string' ? invData.materialId : matchedDoc.id)
    );
  } else {
    // If inventory item does not exist, look up material in materialMaster to create it
    const mmSnap = await getDocs(collection(db, MATERIAL_MASTER_COL));
    const mmDoc = mmSnap.docs.find((d) => {
      const data = d.data();
      return (
        (materialId && (d.id === materialId || data.materialId === materialId)) ||
        (normCode &&
          typeof data.materialCode === 'string' &&
          data.materialCode.trim().toUpperCase() === normCode)
      );
    });

    if (mmDoc) {
      const mmData = mmDoc.data();
      const mmId = mmDoc.id;
      const baseStock = Number(mmData.currentAvailableQty) || 0;
      const newStock = Math.max(0, Number((baseStock + changeKg).toFixed(4)));
      const minStock = Number(mmData.minimumStockKg) || 0;

      const newInventoryItem = {
        materialId: mmData.materialId || mmId,
        materialCode: mmData.materialCode,
        materialName: mmData.materialName,
        currentStockKg: newStock,
        minimumStockKg: minStock,
        averageCost: 0,
        efficiencyPercentage: Number(mmData.efficiencyPercentage) || 0,
        status: computeStockStatus(newStock, minStock),
        lastReceiptDate: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, INVENTORY_COL, mmId), newInventoryItem);
      await syncMasterAvailableQty(
        String(mmData.materialCode || normCode),
        newStock,
        mmData.materialId || mmId
      );
    }
  }
};

