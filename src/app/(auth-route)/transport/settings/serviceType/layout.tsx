'use client';

import { transportVehicleSettings } from 'src/constants/transport-menu';
import ExactPermissionGuard from 'src/components/exact-permission-guard';

const ServiceTypeLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={transportVehicleSettings.servicing.viewPermission}>
    {children}
  </ExactPermissionGuard>
);

export default ServiceTypeLayout;
