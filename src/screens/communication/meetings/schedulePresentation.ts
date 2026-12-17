import type { LabelColor } from 'src/components/label';
import type { ScheduleState } from 'src/redux/communication/schoolScheduleApi';

import { GlobalIcons } from 'src/utils/icons';

export const scheduleStatusColors: Record<ScheduleState, LabelColor> = {
  Draft: 'default',
  Scheduled: 'warning',
  Ongoing: 'success',
  Completed: 'info',
  Cancelled: 'error',
};

export const scheduleSections = {
  basic: {
    title: 'Basic Details',
    icon: GlobalIcons.documentIcon,
    helpText: 'Identifies the meeting or event and its organizers.',
  },
  audience: {
    title: 'Audience',
    icon: GlobalIcons.studentProfile,
    helpText: 'Shows the invitees and available response totals.',
  },
  time: {
    title: 'Date and Time',
    icon: GlobalIcons.calendar,
    helpText: 'Shows the start, end, and repeat pattern for this schedule.',
  },
  location: {
    title: 'Location',
    icon: GlobalIcons.transportStopAddress,
    helpText: 'Shows where invitees can attend or join online.',
  },
  details: {
    title: 'Details',
    icon: GlobalIcons.doc,
    helpText: 'Contains the description and agenda or programme.',
  },
  attachments: {
    title: 'Attachments',
    icon: GlobalIcons.doc,
    helpText: 'Preview or download files shared with this schedule.',
  },
  photos: {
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
