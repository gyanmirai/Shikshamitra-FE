import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';
import { eventPickerDate, usesSeparateClocks } from 'src/redux/calendar/event-schedule';

import { readSchedule, isStoredPoster } from './event-fields';
import { resolveMeetingEventType } from './buildEventPayload';

import type { EventTypeOption, IEventAnnouncement } from '../type';

type EventInput = Partial<Omit<IEventAnnouncement, 'startTime' | 'endTime'>> & {
  startTime?: dayjs.Dayjs | string | null;
  endTime?: dayjs.Dayjs | string | null;
};

const parseClockTime = (value?: unknown) => {
  if (!value) return null;
  if (dayjs.isDayjs(value)) return value.isValid() ? value : null;

  const parsed = dayjs(`2000-01-01T${String(value).replace(/^(\d):/, '0$1:')}`);
  return parsed.isValid() ? parsed : null;
};

const getEventMode = (initialValues: EventInput | null) => {
  if (typeof initialValues?.eventMode === 'string' && initialValues.eventMode) {
    return initialValues.eventMode;
  }

  if (
    initialValues?.mode === 0 ||
    initialValues?.mode === '0' ||
    String(initialValues?.mode).toLowerCase() === 'online'
  ) {
    return 'online';
  }

  return 'offline';
};

function eventRange(event: EventInput | null, yearStart?: string) {
  const separate = usesSeparateClocks(event?.startDate, event?.endDate);
  return {
    startDate: event?.startDate
      ? eventPickerDate(event.startDate, event.startTime ?? null, separate)
      : dayjs(yearStart),
    endDate: event?.endDate ? eventPickerDate(event.endDate, event.endTime ?? null, separate) : null,
  };
}

const toFileData = (value?: string | File | { name: string; url?: string } | null) => {
  if (!value) return null;
  if (value instanceof File) return value;
  if (typeof value === 'object') return isStoredPoster(value.url) ? value : null;
  if (!isStoredPoster(value)) return null;

  return {
    name: value.split('/').pop() || value,
    url: value,
  };
};

export const getEventInitialValues = (
  initialValues: EventInput | null,
  currentYear: { startDate?: string } | null | undefined,
  defaultType?: EventTypeOption
) => {
  const schedule = readSchedule(initialValues);
  const mode = getEventMode(initialValues);
  return {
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
    eventMode: mode,
    onlineLink:
      mode === 'online'
        ? initialValues?.onlineLink || initialValues?.venue || initialValues?.link || ''
        : '',
    venue: mode === 'offline' ? initialValues?.venue || '' : '',
    recurrenceSummary: initialValues?.recurrenceSummary || '',

    // Recurring
    isRecurring: initialValues?.isRecurring || false,
    repeatFrequency: schedule.repeatFrequency || '',
    meetingDate: parseDateOnly(initialValues?.meetingDate) ?? dayjs(),
    startTime: parseClockTime(initialValues?.startTime),
    endTime: parseClockTime(initialValues?.endTime),
    repeatUntil: schedule.repeatUntil ? dayjs(schedule.repeatUntil) : null,
    day: schedule.day || '',

    // Custom recurrence
    customInterval: schedule.customInterval || '', // 'days' | 'weeks' | 'months'
    customIntervalCount: schedule.customIntervalCount ?? 1,
    customDays: schedule.customDays || [],

    // Monthly-specific (Teams-like) options
    monthlyOption: schedule.monthlyOption || 'onDay', // 'onDay' | 'onThe'
    onDay: schedule.onDay ?? parseDateOnly(initialValues?.meetingDate)?.date() ?? dayjs().date(),
    onTheWeek: schedule.onTheWeek || 'First', // First/Second/Third/Fourth/Last
    onTheDay: schedule.onTheDay || 'Monday',
  };
};
