'use client';

import StudentPermissionGuard from 'src/components/student-permission-guard';
import { transportDashboardAccessPermissions } from 'src/constants/transport-menu';

const TransportDashboardLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard permissionKey={transportDashboardAccessPermissions}>
    {children}
  </StudentPermissionGuard>
);

export default TransportDashboardLayout;
