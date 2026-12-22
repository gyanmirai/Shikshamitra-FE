import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';
import { eventPickerDate, usesSeparateClocks } from 'src/redux/calendar/event-schedule';

import { resolveMeetingEventType } from './buildEventPayload';

import type { EventTypeOption, IEventAnnouncement } from '../type';

const parseClockTime = (value?: any) => {
  if (!value) return null;
  if (dayjs.isDayjs(value)) return value.isValid() ? value : null;

  const parsed = dayjs(`2000-01-01T${String(value).replace(/^(\d):/, '0$1:')}`);
  return parsed.isValid() ? parsed : null;
};

const getEventMode = (initialValues: IEventAnnouncement | null) => {
  if (typeof initialValues?.eventMode === 'string' && initialValues.eventMode) {
    return initialValues.eventMode;
  }

  if (initialValues?.mode === 0 || initialValues?.mode === '0') {
    return 'online';
  }

  return 'offline';
};

function eventRange(event: IEventAnnouncement | null, yearStart?: string) {
  const separate = usesSeparateClocks(event?.startDate, event?.endDate);
  return {
    startDate: event?.startDate
      ? eventPickerDate(event.startDate, event.startTime, separate)
      : dayjs(yearStart),
    endDate: event?.endDate ? eventPickerDate(event.endDate, event.endTime, separate) : null,
  };
}

const toFileData = (value?: any) => {
  if (!value) return null;
  if (value instanceof File) return value;
  if (typeof value === 'object') return value;

  return {
    name: value.split('/').pop() || value,
    url: value,
  };
};

export const getEventInitialValues = (
  initialValues: IEventAnnouncement | null,
  currentYear: any,
  defaultType?: EventTypeOption
) => ({
  id: initialValues?.id || '',
  title: initialValues?.title || '',
  description: initialValues?.description || '',
  audience: initialValues?.audienceIds || [],
  duration: initialValues?.duration ?? 0,
  ...eventRange(initialValues, currentYear?.startDate),
  createdBy: initialValues?.createdBy || '',
  createdOn: initialValues?.createdOn ? dayjs(initialValues?.createdOn) : null,
  status: initialValues?.status || 0,
  type: initialValues?.eventTypeId || defaultType?.id || '',
  typeName: initialValues?.eventType?.name || initialValues?.typeName || defaultType?.name || '',
  isMeeting: resolveMeetingEventType(
    initialValues?.eventType?.name || initialValues?.typeName || defaultType?.name,
    initialValues?.eventType?.isMeeting ?? defaultType?.isMeeting
  ),
  attachment: toFileData(initialValues?.attachment || initialValues?.poster),
  link: initialValues?.link || '',
  active: initialValues?.active ?? 1,
  eventMode: getEventMode(initialValues),
  onlineLink: initialValues?.onlineLink || '',
  venue: initialValues?.venue || '',
  recurrenceSummary: initialValues?.recurrenceSummary || '',

  // Recurring
  isRecurring: initialValues?.isRecurring || false,
  repeatFrequency: initialValues?.repeatFrequency || '',
  meetingDate: parseDateOnly(initialValues?.meetingDate) ?? dayjs(),
  startTime: parseClockTime(initialValues?.startTime),
  endTime: parseClockTime(initialValues?.endTime),
  repeatUntil: initialValues?.repeatUntil ? dayjs(initialValues.repeatUntil) : null,
  day: initialValues?.day || '',

  // Custom recurrence
  customInterval: initialValues?.customInterval || '', // 'days' | 'weeks' | 'months'
  customIntervalCount: initialValues?.customIntervalCount ?? 1,
  customDays: initialValues?.customDays || [],

  // Monthly-specific (Teams-like) options
  monthlyOption: initialValues?.monthlyOption || 'onDay', // 'onDay' | 'onThe'
  onDay:
    initialValues?.onDay ??
    (initialValues?.meetingDate ? dayjs(initialValues.meetingDate).date() : dayjs().date()),
  onTheWeek: initialValues?.onTheWeek || 'First', // First/Second/Third/Fourth/Last
  onTheDay: initialValues?.onTheDay || 'Monday',
});
