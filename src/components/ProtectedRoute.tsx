import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getModuleByPath } from '../config/modulePermissions';

export const ProtectedRoute = () => {
  const { user, profile, loading, canViewModule, getFirstAccessibleRoute } = useAuth();
  const location = useLocation();

  if (loading) {
    return null;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (profile?.status === 'Inactive') return <Navigate to="/login" replace />;

  // If user has granular module permissions configured, enforce module-by-module access
  if (profile?.modulePermissions) {
    const matchedModule = getModuleByPath(location.pathname);
    const hasAccess = matchedModule
      ? matchedModule.key === 'qualityControl'
        ? canViewModule('qualityControl') || canViewModule('qualityApproval')
        : canViewModule(matchedModule.key)
      : true;
    if (matchedModule && !hasAccess) {
      const fallback = getFirstAccessibleRoute();
      if (fallback !== location.pathname) {
        return <Navigate to={fallback} replace />;
      }
      return <Navigate to="/login" replace />;
    }
    return <Outlet />;
  }

  // Legacy role-portal redirects for accounts without granular modulePermissions
  const role = (profile?.role || '').toLowerCase();
  if (role.includes('accounts')) {
    if (location.pathname === '/purchase-order' || location.pathname.startsWith('/purchase-order')) {
      return <Navigate to="/accounts/purchase-order" replace />;
    }
    if (location.pathname === '/proforma-invoice' || location.pathname.startsWith('/proforma-invoice')) {
      return <Navigate to="/accounts/proforma-invoice" replace />;
    }
    return <Navigate to="/accounts/finished-goods" replace />;
  }

  if (role.includes('production')) {
    if (location.pathname === '/production-ledger' || location.pathname.startsWith('/production-ledger')) {
      return <Navigate to="/production/production-ledger" replace />;
    }
    if (location.pathname === '/warehouse' || location.pathname.startsWith('/warehouse')) {
      return <Navigate to="/production/warehouse" replace />;
    }
    if (location.pathname === '/inward-receipts' || location.pathname.startsWith('/inward-receipts')) {
      return <Navigate to="/production/inward-receipts" replace />;
    }
    if (location.pathname === '/dispatch' || location.pathname.startsWith('/dispatch')) {
      return <Navigate to="/production/dispatch" replace />;
    }
    if (location.pathname === '/qc-notifications' || location.pathname.startsWith('/qc-notifications')) {
      return <Navigate to="/production/qc-notifications" replace />;
    }
    if (location.pathname === '/quality-control' || location.pathname.startsWith('/quality-control')) {
      return <Navigate to="/production/quality-control" replace />;
    }
    return <Navigate to="/production/production-ledger" replace />;
  }

  return <Outlet />;
};

/** Guards routes that require the Accounts Manager role. */
export const AccountsProtectedRoute = () => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const role = (profile?.role || '').toLowerCase();
  if (role.includes('admin')) {
    if (location.pathname === '/accounts/purchase-order' || location.pathname.startsWith('/accounts/purchase-order')) {
      return <Navigate to="/purchase-order" replace />;
    }
    if (location.pathname === '/accounts/proforma-invoice' || location.pathname.startsWith('/accounts/proforma-invoice')) {
      return <Navigate to="/proforma-invoice" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  if (!role.includes('accounts')) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

/** Guards routes that require the Production Manager role. */
export const ProductionProtectedRoute = () => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;

  if (!user) return <Navigate to="/login" replace />;

  const role = (profile?.role || '').toLowerCase();
  if (role.includes('admin')) {
    if (location.pathname === '/production/quality-control' || location.pathname.startsWith('/production/quality-control')) {
      return <Navigate to="/quality-control" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  if (!role.includes('production')) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};
