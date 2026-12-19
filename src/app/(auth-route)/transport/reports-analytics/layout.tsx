'use client';

import { transportReportPermissions } from 'src/constants/transport-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

const TransportReportsLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard permissionKey={transportReportPermissions.view}>
    {children}
  </StudentPermissionGuard>
);

export default TransportReportsLayout;
