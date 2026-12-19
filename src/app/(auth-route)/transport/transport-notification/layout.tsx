'use client';

import StudentPermissionGuard from 'src/components/student-permission-guard';
import { transportNotificationPermissions } from 'src/constants/transport-menu';

const TransportNotificationLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard permissionKey={transportNotificationPermissions.view}>
    {children}
  </StudentPermissionGuard>
);

export default TransportNotificationLayout;
