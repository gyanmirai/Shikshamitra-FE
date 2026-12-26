import { hrPaths, hrPermissions, hrAppraisalPermissions } from 'src/constants/hr-menus';
import {
  hasGrantedPermission,
  type GrantedPermission,
  hasNavigationPermission,
} from 'src/utils/permissions';

import type { DashboardLinks } from './attention-items';

/** Returns only destinations whose own route guard would let this user in. */
export function getDashboardLinks(permissions: GrantedPermission[] | undefined): DashboardLinks {
  const { attendance, employee, payroll, leaveManagement } = hrPermissions;
  // Each area sits behind its module permission as well as the page permission.
  const can = (root: string, page: string, required: string[] = []) =>
    hasNavigationPermission(permissions, root) &&
    hasNavigationPermission(permissions, page, required);
  const leaveCenter = can(leaveManagement.root, leaveManagement.leaveCenter)
    ? hrPaths.leaveManagement.leaveCenter
    : undefined;
  const payrollHref = can(payroll.root, payroll.overview)
    ? hrPaths.payroll.root
    : can(payroll.root, payroll.dashboard, [payroll.dashboardView])
      ? hrPaths.payroll.dashboard
      : undefined;
  return {
    leaveCenter,
    // Approvals lists one month of the selected year. The team tab lists every waiting request.
    leaveRequests: leaveCenter && `${leaveCenter}?tab=team`,
    payroll: payrollHref,
    attendance: can(attendance.root, `${attendance.dashboard}.View`)
      ? hrPaths.attendance.dashboard
      : undefined,
    markAttendance: can(attendance.root, attendance.markAttendance, [
      `${attendance.markAttendance}.View`,
      `${attendance.markAttendance}.Add`,
    ])
      ? hrPaths.attendance.markAttendance
      : undefined,
    onboarding: can(employee.root, `${employee.onboarding}.View`)
      ? hrPaths.employee.onboarding
      : undefined,
    staff: can(employee.root, employee.list) ? hrPaths.employee.list : undefined,
    appraisals: hasGrantedPermission(permissions, hrAppraisalPermissions.manage)
      ? hrPaths.professionalManagement.appraisals
      : undefined,
  };
}
