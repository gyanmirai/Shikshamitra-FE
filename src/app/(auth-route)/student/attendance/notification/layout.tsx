import type { ReactNode } from 'react';

import StudentPermissionGuard from 'src/components/student-permission-guard';
import { studentAttendanceNotificationPermissions } from 'src/constants/student-menu';

const AttendanceNotificationLayout = ({ children }: { children: ReactNode }) => (
  <StudentPermissionGuard permissionKey={studentAttendanceNotificationPermissions.view}>
    {children}
  </StudentPermissionGuard>
);

export default AttendanceNotificationLayout;
