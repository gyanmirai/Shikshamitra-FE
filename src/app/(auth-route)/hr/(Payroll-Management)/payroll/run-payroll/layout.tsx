'use client';

import { runPayrollEntryPermissions } from 'src/constants/hr-menus';
import StudentPermissionGuard from 'src/components/student-permission-guard';

const RunPayrollLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard permissionKey={runPayrollEntryPermissions}>
    {children}
  </StudentPermissionGuard>
);

export default RunPayrollLayout;
