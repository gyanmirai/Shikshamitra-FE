'use client';

import { hrPermissions } from 'src/constants/hr-menus';
import { useSelectedLayoutSegment } from 'next/navigation';
import StudentPermissionGuard from 'src/components/student-permission-guard';

const EmployeeListLayout = ({ children }: { children: React.ReactNode }) => {
  const segment = useSelectedLayoutSegment();
  const permission =
    segment === 'onboarding'
      ? `${hrPermissions.employee.onboarding}.View`
      : hrPermissions.employee.list;
  return <StudentPermissionGuard permissionKey={permission}>{children}</StudentPermissionGuard>;
};

export default EmployeeListLayout;
