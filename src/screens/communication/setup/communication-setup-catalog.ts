import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';

export const communicationSetupSettings = [
  {
    key: 'announcement-types',
    stage: 'settings',
    title: 'Announcement Type',
    path: communicationPaths.settings.announcementType,
    permission: `${communicationPermissions.settings.announcementType}.View`,
    description: 'Create and maintain the types staff can choose when composing announcements.',
    guidance:
      'Add the types your school uses, set the preferred default, and archive obsolete types.',
  },
  {
    key: 'event-types',
    stage: 'settings',
    title: 'Event Type',
    path: communicationPaths.settings.eventType,
    permission: `${communicationPermissions.settings.eventType}.View`,
    description: 'Configure categories for school events.',
    guidance: 'Add the event types staff need when creating meetings and events.',
  },
  {
    key: 'meeting-types',
    stage: 'settings',
    title: 'Meeting Type',
    path: communicationPaths.settings.meetingType,
    permission: `${communicationPermissions.settings.meetingType}.View`,
    description: 'Configure the types available when planning meetings.',
    guidance: 'Create the meeting types your school uses and select a default if appropriate.',
  },
  {
    key: 'notification-channels',
    stage: 'settings',
    title: 'Notification Channels',
    path: communicationPaths.settings.notificationChannels,
    permission: communicationPermissions.settings.providerSettings,
    description: 'Choose which notification channels are available to staff.',
    guidance: 'Enable the channels appropriate for your school and save the channel selection.',
  },
  {
    key: 'group-management',
    stage: 'groups',
    title: 'Group Management',
    path: communicationPaths.groupManagement,
    permission: communicationPermissions.groupManagement,
    description: 'Create reusable audience groups for the selected academic year.',
    guidance: 'Add groups, define their audience rules and review the members before saving.',
  },
] as const;

export type CommunicationSetupSetting = (typeof communicationSetupSettings)[number];

export const communicationSetupStages = [
  { key: 'settings', title: 'Communication Settings' },
  { key: 'groups', title: 'Group Management' },
  { key: 'review', title: 'Review & Finish' },
] as const;
