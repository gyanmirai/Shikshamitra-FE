'use client';

import { performancePermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';

const ProfessionalManagementLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={performancePermissions}>
    {children}
  </ExactPermissionGuard>
);

export default ProfessionalManagementLayout;
