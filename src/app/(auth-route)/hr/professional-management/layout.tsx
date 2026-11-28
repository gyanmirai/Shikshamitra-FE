'use client';

import { teacherPilotPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';

const ProfessionalManagementLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={teacherPilotPermissions}>
    {children}
  </ExactPermissionGuard>
);

export default ProfessionalManagementLayout;
