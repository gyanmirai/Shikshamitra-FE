'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { hasGrantedPermission } from 'src/utils/permissions';
import StudentPermissionGuard from 'src/components/student-permission-guard';
import { transportPermissions, transportAttendancePermissions } from 'src/constants/transport-menu';

export default function Layout({ children }: { children: React.ReactNode }) {
  const allowed = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportAttendancePermissions.view)
  );
  return (
    <StudentPermissionGuard permissionKey={transportPermissions.attendance}>
      {allowed ? children : <View403 />}
    </StudentPermissionGuard>
  );
}
