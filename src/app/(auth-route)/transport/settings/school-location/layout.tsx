'use client';

import type { ReactNode } from 'react';

import StudentPermissionGuard from 'src/components/student-permission-guard';
import { transportSchoolLocationPermissions } from 'src/constants/transport-menu';

export default function SchoolLocationLayout({ children }: { children: ReactNode }) {
  return (
    <StudentPermissionGuard permissionKey={transportSchoolLocationPermissions.view}>
      {children}
    </StudentPermissionGuard>
  );
}
