import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';

import { useVerifiedStaffOwner } from '../../hooks/use-verified-staff-owner';

export { ReadFailure, HrHistory as NotificationHistory } from '../../components/hr-history';

export function useNotificationAccess() {
  const owner = useVerifiedStaffOwner();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const enable = hasGrantedPermission(permissions, hrPermissions.notificationActions.add);
  return {
    owner,
    view: hasGrantedPermission(permissions, hrPermissions.notificationActions.view),
    enable,
    disable: hasGrantedPermission(permissions, hrPermissions.notificationActions.delete),
    invitations: hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.View`),
    edit: enable && hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.Edit`),
  };
}
