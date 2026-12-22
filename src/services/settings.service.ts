import { doc, onSnapshot, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/firebaseConfig';

const getSettingsDoc = () => {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return doc(db, 'settings', 'global');
};

// ── SHA-256 hash helper ──────────────────────────────────────────────────────
// Lock password is never stored in plaintext. We hash it before storing and
// compare hashes — the real password is only ever known to the admin.
const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Default lock password hash — hash of 'admin' (SHA-256)
// To change the default, update this hash value
const DEFAULT_LOCK_PASSWORD = 'admin';

export const subscribeToLockStatus = (onUpdate: (locked: boolean) => void) => {
  if (!isFirebaseConfigured || !db) {
    return () => {};
  }
  const settingsDoc = getSettingsDoc();
  return onSnapshot(settingsDoc, async (docSnap) => {
    if (docSnap.exists()) {
      onUpdate(docSnap.data().locked !== false); // default to true if undefined
    } else {
      // Initialize if it doesn't exist — store hash, not plaintext
      const hash = await hashPassword(DEFAULT_LOCK_PASSWORD);
      setDoc(settingsDoc, { locked: true, lockPasswordHash: hash }).then(() => {
        onUpdate(true);
      });
    }
  });
};

export const verifyLockPassword = async (password: string): Promise<boolean> => {
  const settingsDoc = getSettingsDoc();
  const docSnap = await getDoc(settingsDoc);
  const inputHash = await hashPassword(password);

  if (docSnap.exists()) {
    const data = docSnap.data();

    // Support hashed comparison (new format)
    if (data.lockPasswordHash) {
      return data.lockPasswordHash === inputHash;
    }

    // Legacy: plaintext field exists — migrate it to hash and then compare
    if (data.lockpassword) {
      const legacyHash = await hashPassword(data.lockpassword);
      // Migrate to hashed storage, removing plaintext
      await updateDoc(settingsDoc, {
        lockPasswordHash: legacyHash,
        lockpassword: null, // remove legacy plaintext field
      });
      return legacyHash === inputHash;
    }
  }

  // Initialize if it doesn't exist — use default password
  const defaultHash = await hashPassword(DEFAULT_LOCK_PASSWORD);
  await setDoc(settingsDoc, { locked: true, lockPasswordHash: defaultHash });
  return defaultHash === inputHash;
};

export const toggleLockStatus = async (currentLockedState: boolean): Promise<void> => {
  await updateDoc(getSettingsDoc(), {
    locked: !currentLockedState,
  });
};

// ── Notification Delete Lock (unlocked with 'ADMIN') ─────────────────────────
const NOTIFICATION_UNLOCK_PASSWORD = 'ADMIN';

export const subscribeToNotificationDeleteLock = (
  onUpdate: (locked: boolean) => void,
) => {
  if (!isFirebaseConfigured || !db) {
    return () => {};
  }
  const settingsDoc = getSettingsDoc();
  return onSnapshot(settingsDoc, async (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      onUpdate(data.notificationDeleteLocked !== false);
    } else {
      const defaultHash = await hashPassword(DEFAULT_LOCK_PASSWORD);
      const notifHash = await hashPassword(NOTIFICATION_UNLOCK_PASSWORD);
      await setDoc(
        settingsDoc,
        {
          locked: true,
          lockPasswordHash: defaultHash,
          notificationDeleteLocked: true,
          notificationDeleteLockPasswordHash: notifHash,
        },
        { merge: true },
      );
      onUpdate(true);
    }
  });
};

export const verifyNotificationDeletePassword = async (
  password: string,
): Promise<boolean> => {
  const settingsDoc = getSettingsDoc();
  const inputHash = await hashPassword(password);
  const docSnap = await getDoc(settingsDoc);

  if (docSnap.exists()) {
    const data = docSnap.data();
    if (data.notificationDeleteLockPasswordHash) {
      return data.notificationDeleteLockPasswordHash === inputHash;
    }
    const notifHash = await hashPassword(NOTIFICATION_UNLOCK_PASSWORD);
    await setDoc(
      settingsDoc,
      { notificationDeleteLockPasswordHash: notifHash },
      { merge: true },
    );
    return notifHash === inputHash;
  }

  const notifHash = await hashPassword(NOTIFICATION_UNLOCK_PASSWORD);
  await setDoc(
    settingsDoc,
    {
      notificationDeleteLocked: true,
      notificationDeleteLockPasswordHash: notifHash,
    },
    { merge: true },
  );
  return notifHash === inputHash;
};

export const setNotificationDeleteLock = async (locked: boolean): Promise<void> => {
  await setDoc(
    getSettingsDoc(),
    { notificationDeleteLocked: locked },
    { merge: true },
  );
};

/* ========================================================================== */
/* PER-MODULE ACCESS LOCK SETTINGS                                            */
/* ========================================================================== */

const ACCESS_LOCK_DOC = doc(db, 'settings', 'access_lock_settings');

export interface ModuleLockState {
  lockEdit: boolean;
  lockDelete: boolean;
}

export interface AccessLockSettings {
  locks: Record<string, ModuleLockState>;
  passwordHash?: string;
  recoveryPassword?: string;
  updatedAt?: string;
  updatedBy?: string;
  updatedByName?: string;
}

export const subscribeAccessLockSettings = (
  onUpdate: (settings: AccessLockSettings) => void
) => {
  return onSnapshot(
    ACCESS_LOCK_DOC,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ locks: {} });
        return;
      }
      const data = snap.data() || {};
      const locks: Record<string, ModuleLockState> = {};
      if (data.locks && typeof data.locks === 'object') {
        Object.entries(data.locks).forEach(([key, val]: [string, any]) => {
          if (val && typeof val === 'object') {
            locks[key] = {
              lockEdit: Boolean(val.lockEdit),
              lockDelete: Boolean(val.lockDelete),
            };
          }
        });
      }
      onUpdate({
        locks,
        passwordHash: typeof data.passwordHash === 'string' ? data.passwordHash : undefined,
        recoveryPassword:
          typeof data.recoveryPassword === 'string' ? data.recoveryPassword : undefined,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedByName: typeof data.updatedByName === 'string' ? data.updatedByName : undefined,
      });
    },
    (err) => {
      console.error('Access lock settings subscription error:', err);
    }
  );
};

export const setInitialAccessLockPassword = async (
  newPassword: string,
  recoveryPassword: string,
  uid?: string,
  userName?: string
): Promise<void> => {
  const passwordHash = await hashPassword(newPassword);
  await setDoc(
    ACCESS_LOCK_DOC,
    {
      passwordHash,
      recoveryPassword: recoveryPassword.trim() || 'admin',
      updatedAt: new Date().toISOString(),
      updatedBy: uid || '',
      updatedByName: userName || '',
    },
    { merge: true }
  );
};

export const verifyAccessLockPassword = async (password: string): Promise<boolean> => {
  const snap = await getDoc(ACCESS_LOCK_DOC);
  if (!snap.exists()) return false;
  const data = snap.data();
  if (!data?.passwordHash) return false;
  const inputHash = await hashPassword(password);
  return data.passwordHash === inputHash;
};

export const resetAccessLockPassword = async (
  recoveryOrCurrent: string,
  newPassword: string,
  uid?: string,
  userName?: string
): Promise<void> => {
  const snap = await getDoc(ACCESS_LOCK_DOC);
  const data = snap.exists() ? snap.data() : {};
  const inputHash = await hashPassword(recoveryOrCurrent);
  const storedRecovery = (data?.recoveryPassword as string) || 'admin';
  const matchesCurrent = Boolean(data?.passwordHash && data.passwordHash === inputHash);
  const matchesRecovery = recoveryOrCurrent === storedRecovery;

  if (!matchesCurrent && !matchesRecovery) {
    throw new Error('Recovery / current password is incorrect.');
  }

  const nextHash = await hashPassword(newPassword);
  await setDoc(
    ACCESS_LOCK_DOC,
    {
      passwordHash: nextHash,
      recoveryPassword: storedRecovery,
      updatedAt: new Date().toISOString(),
      updatedBy: uid || '',
      updatedByName: userName || '',
    },
    { merge: true }
  );
};

export const saveAccessLockModules = async (
  locks: Record<string, ModuleLockState>,
  uid?: string,
  userName?: string
): Promise<void> => {
  await setDoc(
    ACCESS_LOCK_DOC,
    {
      locks,
      updatedAt: new Date().toISOString(),
      updatedBy: uid || '',
      updatedByName: userName || '',
    },
    { merge: true }
  );
};
