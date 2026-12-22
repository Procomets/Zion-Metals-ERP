import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebaseConfig';
import type {
  SupervisorMasterEntry,
  FurnaceMasterEntry,
  OperatorMasterEntry,
  TaxIssueSettings,
} from '../types/generalSettings.types';

const SETTINGS_COL = 'settings';
const SUPERVISORS_DOC = 'supervisorMaster';
const FURNACES_DOC = 'furnaceMaster';
const OPERATORS_DOC = 'operatorMaster';
const TAX_ISSUE_DOC = 'taxIssueSettings';

const normalizeKey = (val: string) => val.trim().replace(/\s+/g, ' ').toLowerCase();

const makeId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const sortByText = <T>(list: T[], getter: (item: T) => string): T[] =>
  [...list].sort((a, b) =>
    getter(a).localeCompare(getter(b), undefined, { numeric: true, sensitivity: 'base' })
  );

const readItems = async <T>(docKey: string): Promise<T[]> => {
  const snap = await getDoc(doc(db, SETTINGS_COL, docKey));
  if (!snap.exists()) return [];
  const data = snap.data();
  return Array.isArray(data?.items) ? (data.items as T[]) : [];
};

const writeItems = async <T>(docKey: string, items: T[]): Promise<void> => {
  await setDoc(
    doc(db, SETTINGS_COL, docKey),
    { items, updatedAt: serverTimestamp() },
    { merge: true }
  );
};

// ─── Supervisors ──────────────────────────────────────────────────────────────
export const subscribeSupervisors = (
  callback: (list: SupervisorMasterEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, SETTINGS_COL, SUPERVISORS_DOC),
    (snap) => {
      const items = snap.exists() && Array.isArray(snap.data()?.items)
        ? (snap.data().items as SupervisorMasterEntry[])
        : [];
      callback(sortByText(items, (i) => i.name || ''));
    },
    (err) => {
      console.warn('Supervisor master subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const addSupervisor = async (
  name: string,
  contactNo = ''
): Promise<SupervisorMasterEntry> => {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Supervisor Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<SupervisorMasterEntry>(SUPERVISORS_DOC);
  if (items.some((i) => normalizeKey(i.name || '') === normalizedName)) {
    throw new Error(`Supervisor "${cleanName}" already exists.`);
  }

  const entry: SupervisorMasterEntry = {
    id: makeId(),
    name: cleanName,
    normalizedName,
    contactNo: contactNo.trim(),
  };
  await writeItems(SUPERVISORS_DOC, [...items, entry]);
  return entry;
};

export const ensureSupervisorExists = async (
  name: string,
  contactNo = ''
): Promise<string> => {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Supervisor Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<SupervisorMasterEntry>(SUPERVISORS_DOC);
  const existing = items.find((i) => normalizeKey(i.name || '') === normalizedName);
  if (existing) return existing.name;

  const entry: SupervisorMasterEntry = {
    id: makeId(),
    name: cleanName,
    normalizedName,
    contactNo: contactNo.trim(),
  };
  await writeItems(SUPERVISORS_DOC, [...items, entry]);
  return cleanName;
};

export const updateSupervisor = async (
  id: string,
  updates: { name: string; contactNo?: string }
): Promise<void> => {
  const cleanName = updates.name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Supervisor Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<SupervisorMasterEntry>(SUPERVISORS_DOC);
  if (items.some((i) => i.id !== id && normalizeKey(i.name || '') === normalizedName)) {
    throw new Error(`Supervisor "${cleanName}" already exists.`);
  }

  const next = items.map((i) =>
    i.id === id
      ? { ...i, name: cleanName, normalizedName, contactNo: (updates.contactNo || '').trim() }
      : i
  );
  await writeItems(SUPERVISORS_DOC, next);
};

export const deleteSupervisor = async (id: string): Promise<void> => {
  const items = await readItems<SupervisorMasterEntry>(SUPERVISORS_DOC);
  await writeItems(
    SUPERVISORS_DOC,
    items.filter((i) => i.id !== id)
  );
};

// ─── Furnaces ─────────────────────────────────────────────────────────────────
export const subscribeFurnaces = (
  callback: (list: FurnaceMasterEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, SETTINGS_COL, FURNACES_DOC),
    (snap) => {
      const items = snap.exists() && Array.isArray(snap.data()?.items)
        ? (snap.data().items as FurnaceMasterEntry[])
        : [];
      callback(sortByText(items, (i) => i.furnaceNo || ''));
    },
    (err) => {
      console.warn('Furnace master subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const addFurnace = async (
  furnaceNo: string,
  description = ''
): Promise<FurnaceMasterEntry> => {
  const cleanNo = furnaceNo.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!cleanNo) throw new Error('Furnace No is required.');
  const normalizedFurnaceNo = normalizeKey(cleanNo);

  const items = await readItems<FurnaceMasterEntry>(FURNACES_DOC);
  if (items.some((i) => normalizeKey(i.furnaceNo || '') === normalizedFurnaceNo)) {
    throw new Error(`Furnace "${cleanNo}" already exists.`);
  }

  const entry: FurnaceMasterEntry = {
    id: makeId(),
    furnaceNo: cleanNo,
    normalizedFurnaceNo,
    description: description.trim(),
  };
  await writeItems(FURNACES_DOC, [...items, entry]);
  return entry;
};

export const ensureFurnaceExists = async (
  furnaceNo: string,
  description = ''
): Promise<string> => {
  const cleanNo = furnaceNo.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!cleanNo) throw new Error('Furnace No is required.');
  const normalizedFurnaceNo = normalizeKey(cleanNo);

  const items = await readItems<FurnaceMasterEntry>(FURNACES_DOC);
  const existing = items.find((i) => normalizeKey(i.furnaceNo || '') === normalizedFurnaceNo);
  if (existing) return existing.furnaceNo;

  const entry: FurnaceMasterEntry = {
    id: makeId(),
    furnaceNo: cleanNo,
    normalizedFurnaceNo,
    description: description.trim(),
  };
  await writeItems(FURNACES_DOC, [...items, entry]);
  return cleanNo;
};

export const updateFurnace = async (
  id: string,
  updates: { furnaceNo: string; description?: string }
): Promise<void> => {
  const cleanNo = updates.furnaceNo.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!cleanNo) throw new Error('Furnace No is required.');
  const normalizedFurnaceNo = normalizeKey(cleanNo);

  const items = await readItems<FurnaceMasterEntry>(FURNACES_DOC);
  if (items.some((i) => i.id !== id && normalizeKey(i.furnaceNo || '') === normalizedFurnaceNo)) {
    throw new Error(`Furnace "${cleanNo}" already exists.`);
  }

  const next = items.map((i) =>
    i.id === id
      ? {
          ...i,
          furnaceNo: cleanNo,
          normalizedFurnaceNo,
          description: (updates.description || '').trim(),
        }
      : i
  );
  await writeItems(FURNACES_DOC, next);
};

export const deleteFurnace = async (id: string): Promise<void> => {
  const items = await readItems<FurnaceMasterEntry>(FURNACES_DOC);
  await writeItems(
    FURNACES_DOC,
    items.filter((i) => i.id !== id)
  );
};

// ─── Operators ────────────────────────────────────────────────────────────────
export const subscribeOperators = (
  callback: (list: OperatorMasterEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, SETTINGS_COL, OPERATORS_DOC),
    (snap) => {
      const items = snap.exists() && Array.isArray(snap.data()?.items)
        ? (snap.data().items as OperatorMasterEntry[])
        : [];
      callback(sortByText(items, (i) => i.name || ''));
    },
    (err) => {
      console.warn('Operator master subscription error:', err.message);
      onError?.(err);
    }
  );
};

export const addOperator = async (
  name: string,
  contactNo = ''
): Promise<OperatorMasterEntry> => {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Operator Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<OperatorMasterEntry>(OPERATORS_DOC);
  if (items.some((i) => normalizeKey(i.name || '') === normalizedName)) {
    throw new Error(`Operator "${cleanName}" already exists.`);
  }

  const entry: OperatorMasterEntry = {
    id: makeId(),
    name: cleanName,
    normalizedName,
    contactNo: contactNo.trim(),
  };
  await writeItems(OPERATORS_DOC, [...items, entry]);
  return entry;
};

export const ensureOperatorExists = async (
  name: string,
  contactNo = ''
): Promise<string> => {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Operator Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<OperatorMasterEntry>(OPERATORS_DOC);
  const existing = items.find((i) => normalizeKey(i.name || '') === normalizedName);
  if (existing) return existing.name;

  const entry: OperatorMasterEntry = {
    id: makeId(),
    name: cleanName,
    normalizedName,
    contactNo: contactNo.trim(),
  };
  await writeItems(OPERATORS_DOC, [...items, entry]);
  return cleanName;
};

export const updateOperator = async (
  id: string,
  updates: { name: string; contactNo?: string }
): Promise<void> => {
  const cleanName = updates.name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Operator Name is required.');
  const normalizedName = normalizeKey(cleanName);

  const items = await readItems<OperatorMasterEntry>(OPERATORS_DOC);
  if (items.some((i) => i.id !== id && normalizeKey(i.name || '') === normalizedName)) {
    throw new Error(`Operator "${cleanName}" already exists.`);
  }

  const next = items.map((i) =>
    i.id === id
      ? { ...i, name: cleanName, normalizedName, contactNo: (updates.contactNo || '').trim() }
      : i
  );
  await writeItems(OPERATORS_DOC, next);
};

export const deleteOperator = async (id: string): Promise<void> => {
  const items = await readItems<OperatorMasterEntry>(OPERATORS_DOC);
  await writeItems(
    OPERATORS_DOC,
    items.filter((i) => i.id !== id)
  );
};

/* ========================================================================== */
/* TAX & ISSUE SETTINGS                                                       */
/* ========================================================================== */

export const DEFAULT_TAX_ISSUE_SETTINGS: TaxIssueSettings = {
  companyName: 'ZION METALS',
  gstin: '',
  addressLine1: '',
  addressLine2: '',
  cityState: '',
  gstStateCode: '33',
  pinCode: '',
  pan: '',
  defaultHsnSac: '7601',
  officialPhone: '',
  contactNoDc: '',
  billingEmail: '',
  tagline: 'Aluminium Alloy Manufacturing & Ingot Casting',
  bankName: '',
  accountHolderName: 'ZION METALS',
  accountNumber: '',
  ifscCode: '',
  bankBranch: '',
  upiId: '',
  cgstRate: 9,
  sgstRate: 9,
  igstRate: 18,
  signatoryName: 'Authorised Signatory',
  signatoryDesignation: 'Authorised Signatory',
  legalDeclaration:
    'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
  termsAndConditions:
    'Mode/Terms of Payment: 30 Days Credit\nDisputes, if any, subject to local jurisdiction only.',
};

export const subscribeTaxIssueSettings = (
  callback: (data: TaxIssueSettings) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, SETTINGS_COL, TAX_ISSUE_DOC),
    (snap) => {
      if (!snap.exists()) {
        callback({ ...DEFAULT_TAX_ISSUE_SETTINGS });
        return;
      }
      callback({ ...DEFAULT_TAX_ISSUE_SETTINGS, ...(snap.data() as Partial<TaxIssueSettings>) });
    },
    (err) => {
      console.error('Tax & Issue settings subscription error:', err);
    }
  );
};

export const getTaxIssueSettings = async (): Promise<TaxIssueSettings> => {
  const snap = await getDoc(doc(db, SETTINGS_COL, TAX_ISSUE_DOC));
  if (!snap.exists()) return { ...DEFAULT_TAX_ISSUE_SETTINGS };
  return { ...DEFAULT_TAX_ISSUE_SETTINGS, ...(snap.data() as Partial<TaxIssueSettings>) };
};

export const saveTaxIssueSettings = async (settings: TaxIssueSettings): Promise<void> => {
  await setDoc(
    doc(db, SETTINGS_COL, TAX_ISSUE_DOC),
    {
      ...settings,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
};
