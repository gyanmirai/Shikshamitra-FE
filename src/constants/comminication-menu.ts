import { communicationPath } from 'src/routes/paths';

import menuIconView from './icon-view';
import { calendarPermissions } from './calendar-menu';
import { defaultModulePermissionName } from './student-menu';

const defaultCommunicationPermissionName = 'Communication.';

export const communicationPaths = {
  dashboard: '/communication/dashboard',
  setup: '/communication/setup',
  announcements: '/communication/announcement',
  schedules: '/communication/meetings',
  personalSchedule: '/school-schedule',
  groupManagement: '/communication/group-management',
  appointments: '/communication/appointments',
  feedback: '/communication/feedback',
  reports: '/communication/reports',
  notification: {
    root: '',
    sent: '/communication/notification/send-notification',
    templates: '/communication/notification/templates',
    setting: '/communication/notification/notificationSetting',
  },
  history: '/communication/notification-history',
  inbox: '/communication/messages',
  settings: {
    root: '/communication/settings',
    announcementType: '/communication/settings/announcementType',
    notificationChannels: '/communication/settings/notification-channels',
    eventType: '/communication/settings/eventType',
    meetingType: '/communication/settings/meetingType',
    deliveryChannelType: '/communication/settings/deliveryChannelType',
  },
};

export const communicationPermissions = {
  root: `${defaultModulePermissionName}Communication`,
  dashboard: `${defaultModulePermissionName}${defaultCommunicationPermissionName}Dashboard`,
  announcement: `${defaultModulePermissionName}${defaultCommunicationPermissionName}Announcements`,
  announcementView: 'Communication.Announcements.View',
  announcementAdd: 'Communication.Announcements.Add',
  announcementSend: 'Communication.Announcements.Send',
  announcementDelete: 'Communication.Announcements.Delete',
  groupManagement: calendarPermissions.groupManagement,
  appointmentsView: 'Communication.Appointments.View',
  appointmentsApprove: 'Communication.Appointments.Approve',
  feedbackView: 'Communication.FamilySuggestions.View',
  feedbackAdd: 'Communication.FamilySuggestions.Add',
  notification: {
    root: `${defaultModulePermissionName}${defaultCommunicationPermissionName}Notification`,
    sent: `${defaultCommunicationPermissionName}Notification.SentNotification`,
    templates: `${defaultCommunicationPermissionName}Notification.Templates`,
    setting: `${defaultCommunicationPermissionName}Notification.NotificationSetting`,
  },
  history: `${defaultCommunicationPermissionName}History.View`,
  inbox: `${defaultCommunicationPermissionName}Inbox.View`,
  settings: {
    root: `${defaultModulePermissionName}${defaultCommunicationPermissionName}Settings`,
    announcementType: `${defaultCommunicationPermissionName}Settings.AnnouncementType`,
    eventType: `${defaultCommunicationPermissionName}Settings.EventType`,
    meetingType: `${defaultCommunicationPermissionName}Settings.MeetingType`,
    providerSettings: `${defaultCommunicationPermissionName}Settings.ProviderSettings.View`,
    manageProviderSettings: `${defaultCommunicationPermissionName}Settings.ProviderSettings.Add`,
  },
};

export const communicationSettingsVisibility = [
  communicationPermissions.root,
  communicationPermissions.settings.root,
];

export const communicationSetupViewPermissions = [
  `${communicationPermissions.settings.announcementType}.View`,
  `${communicationPermissions.settings.eventType}.View`,
  `${communicationPermissions.settings.meetingType}.View`,
  communicationPermissions.settings.providerSettings,
  communicationPermissions.groupManagement,
];

const providerSettingsItem = {
  title: 'Provider Settings',
  path: communicationPaths.settings.deliveryChannelType,
  _action: 'settings-deliveryChannelType',
  permissionName: communicationPermissions.settings.providerSettings,
  icon: menuIconView('mdi:message-cog-outline'),
};

const createCommunicationModule = (includeProviderSettings: boolean) => ({
  [communicationPath]: [
    {
      subheader: '',
      items: [
        {
          title: 'Dashboard',
          path: communicationPaths.dashboard,
          _action: 'dashboard',
          shortcutKey: 'Alt+C+1',
          shortcutKeyName: 'Alt+C+1',
          permissionName: communicationPermissions.dashboard,
          icon: menuIconView('mdi:view-dashboard-outline'),
        },
        {
          title: 'Announcements',
          path: communicationPaths.announcements,
          _action: 'announcement',
          shortcutKey: 'Alt+C+A',
          shortcutKeyName: 'Alt+C+A',
          permissionName: includeProviderSettings ? communicationPermissions.announcementView : communicationPermissions.announcement,
          visibilityPermissionName: communicationPermissions.announcement,
          requiredAllPermissions: [communicationPermissions.announcementView],
          icon: menuIconView('mdi:bullhorn-outline'),
        },
        {
          title: 'Meetings & Events',
          path: communicationPaths.schedules,
          _action: 'meetings',
          permissionName: communicationPermissions.root,
          icon: menuIconView('mdi:calendar-clock-outline'),
        },
        {
          title: 'Group Management',
          path: communicationPaths.groupManagement,
          _action: 'group-management',
          shortcutKey: 'Alt+C+G',
          shortcutKeyName: 'Alt+C+G',
          permissionName: communicationPermissions.groupManagement,
          requiredAllPermissions: [communicationPermissions.root],
          icon: menuIconView('mdi:account-group-outline'),
        },
        {
          title: 'Appointments',
          path: communicationPaths.appointments,
          _action: 'appointments',
          permissionName: communicationPermissions.appointmentsView,
          requiredAllPermissions: [communicationPermissions.root],
          icon: menuIconView('mdi:calendar-account-outline'),
        },
        {
          title: 'Feedback',
          path: communicationPaths.feedback,
          _action: 'feedback',
          permissionName: communicationPermissions.feedbackView,
          requiredAllPermissions: [communicationPermissions.root],
          icon: menuIconView('mdi:message-reply-text-outline'),
        },
        {
          title: 'Reports',
          path: communicationPaths.reports,
          _action: 'reports',
          permissionName: communicationPermissions.root,
          icon: menuIconView('mdi:file-chart-outline'),
        },
        {
          title: 'Settings',
          path: communicationPaths.settings.root,
          _action: 'settings',
          shortcutKey: 'Alt+C+S',
          shortcutKeyName: 'Alt+C+S',
          permissionName: communicationPermissions.settings.root,
          icon: menuIconView('mdi:cog-outline'),
          children: [
            {
              title: 'Announcement Type',
              path: communicationPaths.settings.announcementType,
              _action: 'settings-announcementType',
              shortcutKey: 'Alt+C+S+5',
              shortcutKeyName: 'Alt+C+S+5',
              permissionName: `${communicationPermissions.settings.announcementType}.View`,
              requiredAllPermissions: communicationSettingsVisibility,
              icon: menuIconView('mdi:format-list-bulleted'),
            },
            {
              title: 'Event Type',
              path: communicationPaths.settings.eventType,
              _action: 'settings-eventType',
              permissionName: `${communicationPermissions.settings.eventType}.View`,
              requiredAllPermissions: communicationSettingsVisibility,
              icon: menuIconView('mdi:calendar-outline'),
            },
            {
              title: 'Meeting Type',
              path: communicationPaths.settings.meetingType,
              _action: 'settings-meetingType',
              permissionName: `${communicationPermissions.settings.meetingType}.View`,
              requiredAllPermissions: communicationSettingsVisibility,
              icon: menuIconView('mdi:calendar-account-outline'),
            },
            ...(includeProviderSettings
              ? [providerSettingsItem]
              : [
                  {
                    title: 'Notification Channels',
                    path: communicationPaths.settings.notificationChannels,
                    _action: 'settings-notificationChannels',
                    permissionName: communicationPermissions.settings.providerSettings,
                    requiredAllPermissions: communicationSettingsVisibility,
                    icon: menuIconView('mdi:message-cog-outline'),
                  },
                ]),
          ],
        },
        ...(!includeProviderSettings
          ? [
              {
                title: 'Setup guide',
                path: communicationPaths.setup,
                _action: 'communication-setup',
                permissionName: communicationSetupViewPermissions,
                requiredAllPermissions: communicationSettingsVisibility,
                icon: menuIconView('mdi:clipboard-list-outline'),
              },
            ]
          : []),
      ],
    },
  ],
});

export const communicationSecurityModule = createCommunicationModule(true);

export default createCommunicationModule(false);
