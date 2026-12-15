'use client';

import ExactPermissionGuard from 'src/components/exact-permission-guard';
import { transportPricingModelPermissions } from 'src/constants/transport-menu';

const PricingModelLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={transportPricingModelPermissions.view}>
    {children}
  </ExactPermissionGuard>
);

export default PricingModelLayout;
