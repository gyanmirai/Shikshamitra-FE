import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentAttendanceNotificationPermissions as actions } from 'src/constants/student-menu';

export function useNotificationAccess() {
  const { user, sessionContext, permissionsInitialized, permissions } = useSelector((state: RootState) => state.auth);
  const identity = { userCacheKey: user?.sub ?? '', tenantCacheKey: sessionContext?.tenantId ?? '' };
  const canView = permissionsInitialized && Boolean(identity.userCacheKey && identity.tenantCacheKey) &&
    hasGrantedPermission(permissions, actions.view);

  return {
    identity,
    canView,
    permissionsInitialized,
    canManage: canView && hasGrantedPermission(permissions, actions.manage),
    canRemove: canView && hasGrantedPermission(permissions, actions.remove),
  };
}

export type StudentNotificationAccess = ReturnType<typeof useNotificationAccess>;
