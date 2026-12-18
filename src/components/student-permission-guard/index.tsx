'use client';

import type { RootState } from 'src/redux/store';
import type { PermissionName } from 'src/utils/permissions';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { SplashScreen } from 'src/components/loading-screen';
import { hasNavigationPermission } from 'src/utils/permissions';

interface Props {
  children: React.ReactNode;
  permissionKey: PermissionName;
  loadingFallback?: React.ReactNode;
}

const StudentPermissionGuard = ({ children, permissionKey, loadingFallback }: Props) => {
  const { permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );

  const hasPermission = hasNavigationPermission(permissions, permissionKey);
  if (loading || !permissionsInitialized) return loadingFallback ?? <SplashScreen />;
  return hasPermission ? children : <View403 />;
};

export default StudentPermissionGuard;
