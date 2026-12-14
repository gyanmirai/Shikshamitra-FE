'use client';

import { transportVehicleSettings } from 'src/constants/transport-menu';
import ExactPermissionGuard from 'src/components/exact-permission-guard';

const VehicleTypeLayout = ({ children }: { children: React.ReactNode }) => (
  <ExactPermissionGuard permissionKey={transportVehicleSettings.vehicle.viewPermission}>
    {children}
  </ExactPermissionGuard>
);

export default VehicleTypeLayout;
