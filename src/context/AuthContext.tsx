// src/context/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
Santhosh
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  missingFirebaseEnvKeys,
} from '../firebase/firebaseConfig';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, type Unsubscribe } from 'firebase/firestore';
import {
  subscribeAccessLockSettings,
  type ModuleLockState,
} from '../services/settings.service';
import { auth, db } from '../firebase/firebaseConfig';
main
import {
  ERP_MODULES,
  countAccessibleModules,
  type ModulePermissionsMap,
} from '../config/modulePermissions';

export interface UserProfile {
  name: string;
  role: string;
  status?: 'Active' | 'Inactive';
  modulePermissions?: ModulePermissionsMap;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginAsAccountsManager: (email: string, password: string) => Promise<void>;
  loginAsProductionManager: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
  canViewModule: (moduleKey: string) => boolean;
  canEditModule: (moduleKey: string) => boolean;
  canDeleteModule: (moduleKey: string) => boolean;
  isModuleEditLocked: (moduleKey: string) => boolean;
  isModuleDeleteLocked: (moduleKey: string) => boolean;
  moduleLocks: Record<string, ModuleLockState>;
  getFirstAccessibleRoute: () => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [moduleLocks, setModuleLocks] = useState<Record<string, ModuleLockState>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
 
    if (!isFirebaseConfigured || !auth || !db) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
 
    let unsubProfile: Unsubscribe | null = null;
    let unsubLocks: Unsubscribe | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubLocks) {
        unsubLocks();
        unsubLocks = null;
      }

 
      if (currentUser) {
        unsubLocks = subscribeAccessLockSettings((settings) => {
          setModuleLocks(settings.locks || {});
        });
        unsubProfile = onSnapshot(
          doc(db, 'users', currentUser.uid),
          (userDoc) => {
            if (userDoc.exists()) {
              const data = userDoc.data();
              setProfile({
                name: data.name || currentUser.displayName || 'Admin User',
                role: data.role || 'Plant Manager',
                status: data.status || 'Active',
                modulePermissions: data.modulePermissions,
              });
            } else {
              setProfile({
                name: currentUser.displayName || 'Admin User',
                role: 'Plant Manager',
                status: 'Active',
              });
            }
            setUser(currentUser);
            setLoading(false);
          },
          (err) => {
            console.error('Failed to load user profile', err);
            setProfile({
              name: currentUser.displayName || 'Admin User',
              role: 'Plant Manager',
              status: 'Active',
            });
            setUser(currentUser);
            setLoading(false);
          }
        );
      } else {
        setUser(null);
        setProfile(null);
        setModuleLocks({});
        setLoading(false);
      }
    });

    return () => {
      if (unsubProfile) unsubProfile();
      if (unsubLocks) unsubLocks();
      unsubscribeAuth();
    };
  }, []);

  const ensureFirebaseReady = () => {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error(
        `Firebase is not configured. Missing ${missingFirebaseEnvKeys.join(', ')} in Zion-Metals-ERP/.env.local.`
      );
    }
  };

  const login = async (email: string, password: string) => {
    ensureFirebaseReady();
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    const userDoc = await getDoc(doc(db, 'users', uid));
    if (!userDoc.exists()) {
      await signOut(auth);
      throw new Error('User profile not found in database.');
    }

    const userData = userDoc.data();
    if (userData.status === 'Inactive') {
      await signOut(auth);
      throw new Error('Your account is inactive. Please contact an administrator.');
    }

    const role = (userData.role || '').toLowerCase();
    const hasGranularAccess = countAccessibleModules(userData.modulePermissions) > 0;
    if (
      role !== 'admin' &&
      !role.includes('accounts') &&
      !role.includes('production') &&
      !hasGranularAccess
    ) {
      await signOut(auth);
      throw new Error(
        'Access Denied: No ERP modules are assigned to this account. Please contact an administrator.'
      );
    }
  };

  const loginAsAccountsManager = async (email: string, password: string) => {
    ensureFirebaseReady();
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    const userDoc = await getDoc(doc(db, 'users', uid));
    if (!userDoc.exists()) {
      await signOut(auth);
      throw new Error('User profile not found in database.');
    }

    const userData = userDoc.data();
    const role = (userData.role || '').toLowerCase();
    if (!role.includes('accounts')) {
      await signOut(auth);
      throw new Error('Access Denied: This portal is restricted to Accounts Managers only.');
    }
  };

  const loginAsProductionManager = async (email: string, password: string) => {
    ensureFirebaseReady();
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    const userDoc = await getDoc(doc(db, 'users', uid));
    if (!userDoc.exists()) {
      await signOut(auth);
      throw new Error('User profile not found in database.');
    }

    const userData = userDoc.data();
    const role = (userData.role || '').toLowerCase();
    if (!role.includes('production')) {
      await signOut(auth);
      throw new Error('Access Denied: This portal is restricted to Production Managers only.');
    }
  };

  const register = async (email: string, password: string, name: string, role: string) => {
    ensureFirebaseReady();
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    if (userCredential.user) {
      const u = userCredential.user;
      await updateProfile(u, { displayName: name });

      await setDoc(doc(db, 'users', u.uid), {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: role,
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (role.toLowerCase() !== 'admin') {
        await signOut(auth);
        throw new Error('REGISTRATION_SUCCESS_NON_ADMIN');
      }
    }
  };

  const logout = async () => {
    if (!isFirebaseConfigured || !auth) return;
    await signOut(auth);
  };

  const isAdminRole = (profile?.role || '').toLowerCase() === 'admin';

  const getEffectivePerm = (moduleKey: string) => {
    if (!profile?.modulePermissions) return undefined;
    if (profile.modulePermissions[moduleKey] !== undefined) {
      return profile.modulePermissions[moduleKey];
    }
    if (moduleKey === 'inwardReceipts') {
      return profile.modulePermissions['warehouse'];
    }
    return undefined;
  };

  const canViewModule = (moduleKey: string): boolean => {
    if (!profile) return false;
    if (profile.modulePermissions) {
      const perm = getEffectivePerm(moduleKey);
      if (perm !== undefined) return Boolean(perm.view);
      // Explicit opt-in required for granular sub-permissions when modulePermissions exists
      if (moduleKey === 'costLedgerProfit' || moduleKey === 'qualityApproval') return false;
      return isAdminRole;
    }
    return isAdminRole;
  };

  const isModuleEditLocked = (moduleKey: string): boolean => {
    if (moduleLocks[moduleKey]?.lockEdit) return true;
    if (moduleKey === 'costLedgerProfit' && moduleLocks['costLedger']?.lockEdit) return true;
    return false;
  };

  const isModuleDeleteLocked = (moduleKey: string): boolean => {
    if (moduleLocks[moduleKey]?.lockDelete) return true;
    if (moduleKey === 'costLedgerProfit' && moduleLocks['costLedger']?.lockDelete) return true;
    return false;
  };

  const canEditModule = (moduleKey: string): boolean => {
    if (!profile) return false;
    // First-preference individual module lock overrides all role & admin permissions
    if (isModuleEditLocked(moduleKey)) return false;
    if (profile.modulePermissions) {
      const perm = getEffectivePerm(moduleKey);
      if (perm !== undefined) return Boolean(perm.edit);
      if (moduleKey === 'costLedgerProfit' || moduleKey === 'qualityApproval') return false;
      return isAdminRole;
    }
    return isAdminRole;
  };

  const canDeleteModule = (moduleKey: string): boolean => {
    if (!profile) return false;
    // First-preference individual module lock overrides all role & admin permissions
    if (isModuleDeleteLocked(moduleKey)) return false;
    if (profile.modulePermissions) {
      const perm = getEffectivePerm(moduleKey);
      if (perm !== undefined) return Boolean(perm.delete);
      if (moduleKey === 'costLedgerProfit' || moduleKey === 'qualityApproval') return false;
      return isAdminRole;
    }
    return isAdminRole;
  };

  const getFirstAccessibleRoute = (): string => {
    if (profile?.modulePermissions) {
      const first = ERP_MODULES.find((m) => profile.modulePermissions?.[m.key]?.view);
      if (first) {
        if (first.key === 'qualityApproval') return '/quality-control';
        if (first.key === 'costLedgerProfit') return '/cost-ledger';
        return first.path;
      }
    }
    const role = (profile?.role || '').toLowerCase();
    if (role.includes('accounts')) return '/accounts/finished-goods';
    if (role.includes('production')) return '/production/production-ledger';
    return '/dashboard';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        login,
        loginAsAccountsManager,
        loginAsProductionManager,
        register,
        logout,
        canViewModule,
        canEditModule,
        canDeleteModule,
        isModuleEditLocked,
        isModuleDeleteLocked,
        moduleLocks,
        getFirstAccessibleRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
