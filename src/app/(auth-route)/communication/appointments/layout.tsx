'use client';

import { communicationPermissions } from 'src/constants/comminication-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

export default function AppointmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPermissionGuard
      permissionKey={communicationPermissions.appointmentsView}
      requiredAllPermissions={[communicationPermissions.root]}
    >
      {children}
    </StudentPermissionGuard>
  );
}
