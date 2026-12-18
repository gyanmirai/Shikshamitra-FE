'use client';

import StudentPermissionGuard from 'src/components/student-permission-guard';
import { academicPermissions } from 'src/constants/academic-menu';

export default function RemarkCategoriesLayout({ children }: { children: React.ReactNode }) {
  return <StudentPermissionGuard permissionKey={`${academicPermissions.studentDiary}.Delete`}>{children}</StudentPermissionGuard>;
}
