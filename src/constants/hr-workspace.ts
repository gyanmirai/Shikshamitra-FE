// Keep the session bootstrap independent of menu rendering and its icon library.
export const approvalWorkflowPath = '/hr/payroll/setting/approval-workflow';
export const attendanceTrackingPath = '/hr/attendance-tracking';

export const isHrWorkspace = (pathname: string) =>
  pathname === '/hr' || pathname.startsWith('/hr/');
