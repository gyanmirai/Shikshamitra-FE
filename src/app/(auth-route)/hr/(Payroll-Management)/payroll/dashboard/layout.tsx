'use client';

import { hrPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';

const PayrollDashboardLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={hrPermissions.dashboardView}>
    <ExactPermissionGuard permissionKey={hrPermissions.payroll.dashboardView}>
      {children}
    </ExactPermissionGuard>
  </ExactPermissionGuard>
);

export default PayrollDashboardLayout;
