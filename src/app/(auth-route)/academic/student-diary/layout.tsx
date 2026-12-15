'use client';

import { academicPermissions } from 'src/constants/academic-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

export default function StudentDiaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPermissionGuard permissionKey={academicPermissions.studentDiary}>
      {children}
    </StudentPermissionGuard>
  );
}
