'use client';

import { communicationPermissions } from 'src/constants/comminication-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

export default function FeedbackLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPermissionGuard
      permissionKey={communicationPermissions.feedbackView}
      requiredAllPermissions={[communicationPermissions.root]}
    >
      {children}
    </StudentPermissionGuard>
  );
}
