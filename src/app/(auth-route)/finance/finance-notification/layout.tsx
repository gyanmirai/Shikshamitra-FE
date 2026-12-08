'use client';

import ExactPermissionGuard from 'src/components/exact-permission-guard';
import { financePermissions, financeNotificationPermissions } from 'src/constants/finance-menu';

const FinanceNotificationLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={financePermissions.notification}>
    <ExactPermissionGuard permissionKey={financeNotificationPermissions.view}>
      {children}
    </ExactPermissionGuard>
  </ExactPermissionGuard>
);

export default FinanceNotificationLayout;
