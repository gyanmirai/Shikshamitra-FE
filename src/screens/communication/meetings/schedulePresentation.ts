import type { LabelColor } from 'src/components/label';
import type { ScheduleState } from 'src/redux/communication/schoolScheduleApi';

import { GlobalIcons } from 'src/utils/icons';

export const scheduleStatusColors: Record<ScheduleState, LabelColor> = {
  Draft: 'default',
  Scheduled: 'warning',
  Sending: 'info',
  Ongoing: 'success',
  Failed: 'error',
  Completed: 'info',
  Cancelled: 'error',
};

const formIconSize = { iconSize: 20, iconContainerSize: 36 } as const;

export const scheduleSections = {
  basic: {
    ...formIconSize,
    title: 'Basic Information',
    icon: GlobalIcons.documentIcon,
    helpText: 'Identifies the meeting or event and its type.',
  },
  audience: {
    ...formIconSize,
    title: 'Audience',
    icon: GlobalIcons.studentProfile,
    helpText: 'Shows the invitees and available response totals.',
  },
  time: {
    ...formIconSize,
    title: 'Date and Time',
    icon: GlobalIcons.calendar,
    helpText: 'Shows the start, end, and repeat pattern for this schedule.',
  },
  location: {
    ...formIconSize,
    title: 'Location',
    icon: GlobalIcons.transportStopAddress,
    helpText: 'Shows where invitees can attend or join online.',
  },
  details: {
    ...formIconSize,
    title: 'Message',
    icon: GlobalIcons.doc,
    helpText: 'Contains the description and agenda or programme.',
  },
  channels: {
    ...formIconSize,
    title: 'Channels',
    icon: GlobalIcons.sendNotification,
    helpText: 'Shows the selected delivery channels.',
  },
  attachments: {
    ...formIconSize,
    title: 'Attachments',
    icon: GlobalIcons.doc,
    helpText: 'Preview or download files shared with this schedule.',
  },
  photos: {
    ...formIconSize,
    title: 'Event Photos',
    icon: GlobalIcons.image,
    helpText: 'Preview or download photos shared for this event.',
  },
} as const;

export const displayLocationMode = {
  InPerson: 'In person',
  Online: 'Online',
  Hybrid: 'Hybrid',
};
