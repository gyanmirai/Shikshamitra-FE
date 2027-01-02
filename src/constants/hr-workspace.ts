// Keep the session bootstrap independent of menu rendering and its icon library.
export const approvalWorkflowPath = '/hr/payroll/setting/approval-workflow';
export const attendanceTrackingPath = '/hr/attendance-tracking';

// Keep direct register entry and the HR menu on the same three grants.
export const registerPermissions = {
  module: 'ShikshaMitra.Module.HR',
  attendance: 'ShikshaMitra.Module.HR.AttendanceManagement',
  tracking: 'HR.AttendanceAndLeave.AttendanceTracking',
} as const;

export const isHrWorkspace = (pathname: string) =>
  pathname === '/hr' || pathname.startsWith('/hr/');
