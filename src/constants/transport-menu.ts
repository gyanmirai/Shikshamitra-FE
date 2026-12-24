import type { NavItemBaseProps } from 'src/components/nav-section';

import { transportPath } from 'src/routes/paths';

import menuIconView from './icon-view';
import { defaultModulePermissionName } from './student-menu';

const defaultTransportPermissionName = 'Transport.';

export const transportPaths = {
  dashboard: '/transport/dashboard',
  setup: '/transport/setup',
  stopManagement: '/transport/stopManagement',
  routeManagement: '/transport/routeManagement',
  vehicleManagement: '/transport/vehicle-management',
  driverManagement: '/transport/driverManagement',
  applicationManagement: '/transport/application-management',
  seatingArrangement: '/transport/seating-arrangement',
  reports: '/transport/reports-analytics',
  attendance: '/transport/attendance',
  notification: '/transport/transport-notification',
  settings: {
    root: '/transport/settings',
    vehicleSettings: '/transport/settings/vehicle',
    vehicleType: '/transport/settings/vehicleType',
    vehicleDocument: '/transport/settings/vehicleDocument',
    serviceType: '/transport/settings/serviceType',
    fuelType: '/transport/settings/fuelType',
    feeConfiguration: '/transport/settings/feeConfiguration',
    zoneAreaConfiguration: '/transport/settings/zoneAreaConfiguration',
    schoolLocation: '/transport/settings/school-location',
  },
};

export const transportPermissions = {
  root: `${defaultModulePermissionName}Transport`,
  dashboard: `${defaultModulePermissionName}${defaultTransportPermissionName}Dashboard`,
  stopManagement: `${defaultModulePermissionName}${defaultTransportPermissionName}StopManagement`,
  routeManagement: `${defaultModulePermissionName}${defaultTransportPermissionName}RouteManagement`,
  vehicleManagement: `${defaultModulePermissionName}${defaultTransportPermissionName}VehicleManagement`,
  driverManagement: `${defaultModulePermissionName}${defaultTransportPermissionName}TransportStaffManagement`,
  applicationManagement: `${defaultModulePermissionName}${defaultTransportPermissionName}ApplicationManagement`,
  reports: `${defaultModulePermissionName}${defaultTransportPermissionName}Reports`,
  attendance: `${defaultModulePermissionName}${defaultTransportPermissionName}Attendance`,
  notification: `${defaultModulePermissionName}${defaultTransportPermissionName}Notification`,
  settings: {
    root: `${defaultModulePermissionName}${defaultTransportPermissionName}Settings`,
    vehicleType: `${defaultTransportPermissionName}Settings.VehicleType`,
    vehicleDocument: `${defaultTransportPermissionName}Settings.VehicleDocument`,
    serviceType: `${defaultTransportPermissionName}Settings.ServicingType`,
    fuelType: `${defaultTransportPermissionName}Settings.FuelType`,
    feeConfiguration: `${defaultTransportPermissionName}Settings.FeeConfiguration`,
    zoneAreaConfiguration: `${defaultTransportPermissionName}Settings.ZoneAreaConfiguration`,
    schoolLocation: `${defaultTransportPermissionName}Settings.SchoolLocation`,
  },
};

export const transportNotificationPermissions = {
  view: 'Transport.Notification.View',
  manage: 'Transport.Notification.Add',
  remove: 'Transport.Notification.Delete',
} as const;

export const transportAttendancePermissions = {
  view: `${transportPermissions.attendance}.View`,
  write: `${transportPermissions.attendance}.Add`,
  officeScope: `${transportPermissions.attendance}.OfficeScope.View`,
} as const;

export const transportSeatingPermissions = {
  view: transportPermissions.applicationManagement,
  write: `${defaultTransportPermissionName}ApplicationManagement.Add`,
} as const;

export const transportRequestPermissions = {
  view: `${defaultTransportPermissionName}ApplicationManagement.View`,
  write: transportSeatingPermissions.write,
} as const;

export const transportReportPermissions = {
  view: `${defaultTransportPermissionName}Reports.View`,
  generate: `${defaultTransportPermissionName}Reports.Add`,
} as const;

export const transportPricingModelPermissions = {
  view: `${transportPermissions.settings.feeConfiguration}.View`,
  write: `${transportPermissions.settings.feeConfiguration}.Add`,
} as const;

export const transportSchoolLocationPermissions = {
  view: `${transportPermissions.settings.schoolLocation}.View`,
  write: `${transportPermissions.settings.schoolLocation}.Add`,
} as const;

export const registerVehiclePermission = `${defaultTransportPermissionName}VehicleManagement.Add`;

export const transportVehicleSetupTitle = 'Vehicle Setup';

export const transportVehicleSettings = {
  vehicle: {
    key: 'vehicle',
    title: 'Vehicle Types',
    path: `${transportPaths.settings.vehicleSettings}?tab=vehicle`,
    viewPermission: `${transportPermissions.settings.vehicleType}.View`,
    writePermission: `${transportPermissions.settings.vehicleType}.Add`,
    deletePermission: `${transportPermissions.settings.vehicleType}.Delete`,
    icon: menuIconView('mdi:car-info'),
  },
  documents: {
    key: 'documents',
    title: 'Vehicle Documents',
    path: `${transportPaths.settings.vehicleSettings}?tab=documents`,
    viewPermission: `${transportPermissions.settings.vehicleDocument}.View`,
    writePermission: `${transportPermissions.settings.vehicleDocument}.Add`,
    deletePermission: `${transportPermissions.settings.vehicleDocument}.Delete`,
    icon: menuIconView('mdi:file-document-outline'),
  },
  servicing: {
    key: 'servicing',
    title: 'Servicing Types',
    path: `${transportPaths.settings.vehicleSettings}?tab=servicing`,
    viewPermission: `${transportPermissions.settings.serviceType}.View`,
    writePermission: `${transportPermissions.settings.serviceType}.Add`,
    deletePermission: `${transportPermissions.settings.serviceType}.Delete`,
    icon: menuIconView('mdi:wrench-outline'),
  },
  layouts: {
    key: 'layouts',
    title: 'Seat Layouts',
    path: `${transportPaths.settings.vehicleSettings}?tab=layouts`,
    viewPermission: `${transportPermissions.settings.vehicleType}.View`,
    writePermission: `${transportPermissions.settings.vehicleType}.Add`,
    deletePermission: `${transportPermissions.settings.vehicleType}.Delete`,
    icon: menuIconView('mdi:seat-passenger'),
  },
} as const;

export const transportVehicleSettingTasks = Object.values(transportVehicleSettings);

export const transportOtherSettingsTasks = [
  {
    title: 'Pricing Model',
    path: transportPaths.settings.feeConfiguration,
    _action: 'fee-configuration',
    shortcutKey: 'Alt+T+S+6',
    shortcutKeyName: 'Alt+T+S+6',
    permissionName: transportPricingModelPermissions.view,
    icon: menuIconView('mdi:cash-multiple'),
  },
  {
    title: 'Zone/Area Configuration',
    path: transportPaths.settings.zoneAreaConfiguration,
    _action: 'zone-area-configuration',
    shortcutKey: 'Alt+T+S+6',
    shortcutKeyName: 'Alt+T+S+6',
    permissionName: transportPermissions.settings.zoneAreaConfiguration,
    icon: menuIconView('mdi:map-legend'),
  },
  {
    title: 'School Location',
    path: transportPaths.settings.schoolLocation,
    _action: 'school-location',
    permissionName: transportSchoolLocationPermissions.view,
    icon: menuIconView('mdi:map-marker-outline'),
  },
];

export const transportSetupViewPermissions = [
  ...transportVehicleSettingTasks.map((task) => task.viewPermission),
  transportPricingModelPermissions.view,
  `${transportPermissions.settings.zoneAreaConfiguration}.View`,
  transportSchoolLocationPermissions.view,
  transportNotificationPermissions.view,
];

export const transportDashboardAccessPermissions = [
  transportPermissions.dashboard,
  ...transportSetupViewPermissions,
];

const vehicleManagementItem = {
  title: 'Vehicle Management',
  path: transportPaths.vehicleManagement,
  _action: 'vehicle-management',
  shortcutKey: 'Alt+T+3',
  shortcutKeyName: 'Alt+T+3',
  permissionName: transportPermissions.vehicleManagement,
  icon: menuIconView('mdi:bus'),
};

const transportStaffItem = {
  title: 'Transport Staff',
  path: transportPaths.driverManagement,
  _action: 'driver-management',
  shortcutKey: 'Alt+T+3',
  shortcutKeyName: 'Alt+T+3',
  permissionName: transportPermissions.driverManagement,
  icon: menuIconView('mdi:card-account-details-outline'),
};

const transportRequestsItem = {
  title: 'Transport Requests',
  path: transportPaths.applicationManagement,
  _action: 'application-management',
  shortcutKey: 'Alt+T+5',
  shortcutKeyName: 'Alt+T+5',
  permissionName: transportPermissions.applicationManagement,
  icon: menuIconView('mdi:file-document-edit-outline'),
};

const seatingArrangementItem = {
  title: 'Seating Arrangement',
  path: transportPaths.seatingArrangement,
  _action: 'seating-arrangement',
  permissionName: transportSeatingPermissions.view,
  icon: menuIconView('mdi:seat-passenger'),
};

type TransportNavItem = Omit<NavItemBaseProps, 'children'> & {
  children?: TransportNavItem[];
  shortcutKey?: string;
};

const createTransportModule = (
  forSecurity: boolean
): Record<typeof transportPath, { subheader: string; items: TransportNavItem[] }[]> => ({
  [transportPath]: [
    {
      subheader: '',
      items: [
        {
          title: 'Dashboard',
          path: transportPaths.dashboard,
          _action: 'transport-dashboard',
          shortcutKey: 'Alt+T+1',
          shortcutKeyName: 'Alt+T+1',
          permissionName: forSecurity
            ? transportPermissions.dashboard
            : transportDashboardAccessPermissions,
          icon: menuIconView('mdi:view-dashboard-outline'),
        },
        ...(forSecurity
          ? [
              {
                title: 'Setup guide',
                path: transportPaths.setup,
                _action: 'transport-setup',
                permissionName: transportSetupViewPermissions,
                icon: menuIconView('mdi:clipboard-list-outline'),
              },
            ]
          : []),
        {
          title: 'Routes & Stops',
          _action: 'routes-and-stops',
          permissionName: [
            transportPermissions.routeManagement,
            transportPermissions.stopManagement,
          ],
          icon: menuIconView('mdi:map-marker-path'),
          children: [
            {
              title: 'Routes',
              path: transportPaths.routeManagement,
              _action: 'route-management',
              shortcutKey: 'Alt+T+2',
              shortcutKeyName: 'Alt+T+2',
              permissionName: transportPermissions.routeManagement,
              icon: menuIconView('mdi:map-marker-path'),
            },
            {
              title: 'Stops',
              path: transportPaths.stopManagement,
              _action: 'stop-management',
              shortcutKey: 'Alt+T+4',
              shortcutKeyName: 'Alt+T+4',
              permissionName: transportPermissions.stopManagement,
              icon: menuIconView('mdi:bus-stop'),
            },
          ],
        },
        ...(forSecurity
          ? [
              vehicleManagementItem,
              transportStaffItem,
              transportRequestsItem,
              seatingArrangementItem,
            ]
          : [
              {
                title: 'Vehicles & Staff',
                _action: 'vehicles-and-staff',
                permissionName: [
                  vehicleManagementItem.permissionName,
                  transportStaffItem.permissionName,
                ],
                icon: menuIconView('mdi:bus'),
                children: [{ ...vehicleManagementItem, title: 'Vehicles' }, transportStaffItem],
              },
              {
                title: 'Member Management',
                _action: 'member-management',
                permissionName: [
                  transportRequestsItem.permissionName,
                  seatingArrangementItem.permissionName,
                ],
                icon: menuIconView('mdi:account-group-outline'),
                children: [
                  transportRequestsItem,
                  { ...seatingArrangementItem, title: 'Seat Allocation' },
                ],
              },
            ]),
        {
          title: forSecurity ? 'Transport Attendance' : 'Attendance',
          path: transportPaths.attendance,
          _action: 'transport-attendance',
          permissionName: transportPermissions.attendance,
          requiredAllPermissions: [transportAttendancePermissions.view],
          permissionChildren: [
            {
              title: 'Trip attendance',
              permissionName: [
                transportAttendancePermissions.view,
                transportAttendancePermissions.write,
              ],
            },
            {
              title: 'Attendance office scope',
              permissionName: [transportAttendancePermissions.officeScope],
            },
          ],
          icon: menuIconView('mdi:clipboard-check-outline'),
        },
        {
          title: 'Reports',
          path: transportPaths.reports,
          _action: 'reports-analytics',
          shortcutKey: 'Alt+T+6',
          shortcutKeyName: 'Alt+T+6',
          permissionName: transportReportPermissions.view,
          visibilityPermissionName: transportPermissions.reports,
          requiredAllPermissions: [transportPermissions.reports],
          icon: menuIconView('mdi:chart-box-outline'),
        },
        {
          title: 'Notifications',
          path: transportPaths.notification,
          _action: 'transport-notifications',
          permissionName: transportPermissions.notification,
          requiredAllPermissions: [transportNotificationPermissions.view],
          icon: menuIconView('mdi:bell-outline'),
        },
        {
          title: 'Settings',
          path: transportPaths.settings.root,
          _action: 'settings',
          shortcutKey: 'Alt+T+S',
          shortcutKeyName: 'Alt+T+S',
          permissionName: transportPermissions.settings.root,
          icon: menuIconView('mdi:cog-outline'),
          children: [
            {
              title: transportVehicleSetupTitle,
              path: transportPaths.settings.vehicleSettings,
              _action: 'vehicle-settings',
              shortcutKey: 'Alt+T+S+1',
              shortcutKeyName: 'Alt+T+S+1',
              permissionName: transportVehicleSettingTasks.map((task) => task.viewPermission),
              icon: menuIconView('mdi:car-cog'),
            },
            ...transportOtherSettingsTasks.map((task) =>
              !forSecurity && task.path === transportPaths.settings.zoneAreaConfiguration
                ? { ...task, title: 'Zone/Area' }
                : task
            ),
          ],
        },
      ],
    },
  ],
});

export const transportSecurityModule = createTransportModule(true);

export default createTransportModule(false);
