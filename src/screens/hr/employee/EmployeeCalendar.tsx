'use client';

import { calendarPermissions } from 'src/constants/calendar-menu';
import CalendarView from 'src/screens/calendar/CalendarView';
import StudentPermissionGuard from 'src/components/student-permission-guard';

// The calendar API scopes events to the signed-in viewer, never to the profile being viewed.
export default function EmployeeCalendar() {
  return (
    <StudentPermissionGuard
      permissionKey={calendarPermissions.view}
      requiredAllPermissions={['HR.Calendar.View']}
    >
      <CalendarView embedded />
    </StudentPermissionGuard>
  );
}
