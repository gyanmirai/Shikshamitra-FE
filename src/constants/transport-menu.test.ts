import { it, expect, describe } from 'vitest';
import { hasNavigationPermission } from 'src/utils/permissions';

import transportModule, {
  transportPaths,
  transportPermissions,
  transportSecurityModule,
  transportSchoolLocationPermissions,
} from './transport-menu';

const menu = Object.values(transportModule).flatMap((groups) =>
  groups.flatMap((group) => group.items)
);
const securityMenu = Object.values(transportSecurityModule).flatMap((groups) =>
  groups.flatMap((group) => group.items)
);

describe('Transport navigation', () => {
  it('keeps eight top-level destinations and the original routes within the two new groups', () => {
    expect(menu.map((item) => item.title)).toEqual([
      'Dashboard',
      'Routes & Stops',
      'Vehicles & Staff',
      'Member Management',
      'Attendance',
      'Reports',
      'Notifications',
      'Settings',
    ]);
    expect(menu.find((item) => item.title === 'Vehicles & Staff')).toMatchObject({
      children: [
        {
          title: 'Vehicles',
          path: transportPaths.vehicleManagement,
          permissionName: transportPermissions.vehicleManagement,
        },
        {
          title: 'Transport Staff',
          path: transportPaths.driverManagement,
          permissionName: transportPermissions.driverManagement,
        },
      ],
    });
    expect(menu.find((item) => item.title === 'Member Management')).toMatchObject({
      children: [
        {
          title: 'Transport Requests',
          path: transportPaths.applicationManagement,
          permissionName: transportPermissions.applicationManagement,
        },
        {
          title: 'Seat Allocation',
          path: transportPaths.seatingArrangement,
          permissionName: transportPermissions.applicationManagement,
        },
      ],
    });
  });

  it('opens a navigation group only when at least one of its child permissions is granted', () => {
    const vehicles = menu.find((item) => item.title === 'Vehicles & Staff')!;
    const members = menu.find((item) => item.title === 'Member Management')!;
    const staffGrant = [{ name: transportPermissions.driverManagement, isGranted: true }];
    const memberGrant = [{ name: transportPermissions.applicationManagement, isGranted: true }];
    expect(hasNavigationPermission(staffGrant, vehicles.permissionName)).toBe(true);
    expect(hasNavigationPermission(staffGrant, members.permissionName)).toBe(false);
    expect(hasNavigationPermission(memberGrant, members.permissionName)).toBe(true);
    expect(hasNavigationPermission([], vehicles.permissionName)).toBe(false);
  });

  it('preserves setup-only access through Dashboard and the original permission catalogue', () => {
    const dashboard = menu.find((item) => item.title === 'Dashboard')!;
    const setupGrant = [{ name: transportSchoolLocationPermissions.view, isGranted: true }];
    expect(hasNavigationPermission(setupGrant, dashboard.permissionName)).toBe(true);
    expect(hasNavigationPermission([], dashboard.permissionName)).toBe(false);
    expect(securityMenu.find((item) => item.title === 'Dashboard')?.permissionName).toBe(
      transportPermissions.dashboard
    );
    expect(securityMenu.find((item) => item.title === 'Vehicle Management')?.permissionName).toBe(
      transportPermissions.vehicleManagement
    );
    expect(securityMenu.find((item) => item.title === 'Seating Arrangement')?.permissionName).toBe(
      transportPermissions.applicationManagement
    );
  });
});
