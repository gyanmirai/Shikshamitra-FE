import { transportPaths, transportPermissions, transportVehicleSettingTasks, transportPricingModelPermissions, transportNotificationPermissions, transportSchoolLocationPermissions } from 'src/constants/transport-menu';

export const transportSetupTasks = [
  { key: 'location', stage: 'location', title: 'School Location',
    description: 'Pin the school accurately to plan stops and calculate route distances.',
    path: transportPaths.settings.schoolLocation, permission: transportSchoolLocationPermissions.view },
  ...transportVehicleSettingTasks.filter((task) => task.key !== 'layouts').map((task) => ({
    key: task.key, stage: 'fleet', title: task.title,
    description: {
      vehicle: 'Define the vehicle types available when registering the school fleet.',
      documents: 'Review the documents and accepted file formats used for vehicle compliance.',
      servicing: 'Define the servicing types used when recording maintenance.',
    }[task.key],
    path: task.path, permission: task.viewPermission,
  })),
  { key: 'zones', stage: 'routes', title: 'Zone/Area Configuration',
    description: 'Group stops into service areas before planning routes.',
    path: transportPaths.settings.zoneAreaConfiguration, permission: `${transportPermissions.settings.zoneAreaConfiguration}.View` },
  { key: 'pricing', stage: 'pricing', title: 'Pricing Model',
    description: 'Choose and lock the fare calculation model for the academic year.',
    path: transportPaths.settings.feeConfiguration, permission: transportPricingModelPermissions.view },
  { key: 'notifications', stage: 'notifications', title: 'Notifications',
    description: 'Publish message templates and enable the transport notices your school needs.',
    path: transportPaths.notification, permission: transportNotificationPermissions.view },
] as const;

export const transportSetupStages = [
  { key: 'welcome', title: 'Welcome' },
  { key: 'location', title: 'School Location' },
  { key: 'fleet', title: 'Fleet Setup' },
  { key: 'routes', title: 'Zones & Areas' },
  { key: 'pricing', title: 'Pricing Model' },
  { key: 'notifications', title: 'Notifications' },
  { key: 'review', title: 'Review & Finish' },
] as const;
