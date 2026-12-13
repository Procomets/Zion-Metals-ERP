import { useAuth } from '../context/AuthContext';

export const useModulePermission = (moduleKey: string) => {
  const { canViewModule, canEditModule, canDeleteModule } = useAuth();
  return {
    canView: canViewModule(moduleKey),
    canEdit: canEditModule(moduleKey),
    canDelete: canDeleteModule(moduleKey),
  };
};
