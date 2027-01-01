import type { RootState } from 'src/redux/store';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { hasGrantedPermission } from 'src/utils/permissions';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { getUserAccountLabel } from './user-record';

import type { UserRecord, UserActionHandler } from './user-record';

export default function UserRowActions({
  user,
  onAction,
}: {
  user: UserRecord;
  onAction: UserActionHandler;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const actor = useSelector((state: RootState) => state.auth.user);
  const actions: AdaptiveThreeDotsAction[] = [];
  const accountLabel = getUserAccountLabel(user);
  if (hasGrantedPermission(permissions, 'AbpIdentity.Users.ManagePermissions')) {
    actions.push(
      {
        id: 'visibility',
        label: `Set Module Visibility for ${accountLabel}`,
        tooltip: 'Set Module Visibility',
        icon: GlobalIcons.eye,
        onClick: () => onAction('visibility', user),
      },
      {
        id: 'permissions',
        label: `Module Permission for ${accountLabel}`,
        tooltip: 'Manage Permissions',
        icon: GlobalIcons.lockIcon,
        onClick: () => onAction('permissions', user),
      }
    );
  }
  if (
    hasGrantedPermission(permissions, 'ShikshaMitra.UserScope.Manage') &&
    hasGrantedPermission(permissions, 'ShikshaMitra.UserScope.View')
  ) {
    actions.push({
      id: 'academic',
      label: actions.length < 2 ? `Academic Permission for ${accountLabel}` : 'Academic Permission',
      icon: 'mdi:school-outline',
      onClick: () => onAction('academic', user),
    });
  }

  const roles = Array.isArray(actor?.role) ? actor.role : [actor?.role];
  if (
    actor?.sub && actor.sub !== user.id &&
    roles.some((role: unknown) => typeof role === 'string' && role.toLowerCase() === 'admin') &&
    hasGrantedPermission(permissions, 'AbpIdentity.Users.Update')
  ) {
    actions.push({
      id: 'recovery',
      label: 'Authenticator recovery',
      icon: 'mdi:shield-key-outline',
      onClick: () => onAction('recovery', user),
    });
  }

  return (
    <AdaptiveThreeDotsActions
      actions={actions}
      moreLabel={`More actions for ${accountLabel}`}
      directActionLimit={2}
      collapseOnOverflow={false}
      placement="left-center"
      sx={{ justifyContent: 'flex-end' }}
    />
  );
}
