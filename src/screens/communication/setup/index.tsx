'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { SplashScreen } from 'src/components/loading-screen';
import { hasGrantedPermission } from 'src/utils/permissions';
import {
  communicationPaths,
  communicationPermissions,
  communicationSettingsVisibility,
  communicationSetupViewPermissions,
} from 'src/constants/comminication-menu';

import CommunicationSetupWorkspace from './CommunicationSetupWorkspace';
import { communicationSetupSettings } from './communication-setup-catalog';

export default function CommunicationSetupScreen() {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { sessionContext, user, permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );

  if (loading || !permissionsInitialized) return <SplashScreen />;
  if (
    sessionContext?.accountMode !== 'tenant' ||
    !sessionContext.tenantId ||
    !user?.sub ||
    !communicationSettingsVisibility.every((name) => hasGrantedPermission(permissions, name)) ||
    !hasGrantedPermission(permissions, communicationSetupViewPermissions)
  ) {
    return <View403 />;
  }

  const visible = communicationSetupSettings.filter(({ permission }) =>
    hasGrantedPermission(permissions, permission)
  );
  const returnTo = hasGrantedPermission(permissions, communicationPermissions.dashboard)
    ? communicationPaths.dashboard
    : visible[0].path;
  const identity = `${sessionContext.tenantId}:${user.sub}`;
  const academicYearId = currentYear?.id ?? '';

  return (
    <CommunicationSetupWorkspace
      key={`${identity}:${academicYearId}`}
      scope={{ tenantCacheKey: identity, academicYearId }}
      visible={visible}
      returnTo={returnTo}
    />
  );
}
