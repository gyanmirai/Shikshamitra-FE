'use client';

import { transportSeatingPermissions } from 'src/constants/transport-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPermissionGuard permissionKey={transportSeatingPermissions.view}>
      {children}
    </StudentPermissionGuard>
  );
}
