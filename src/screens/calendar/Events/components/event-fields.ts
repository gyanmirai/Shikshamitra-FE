import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';

import type { IEventAnnouncement } from '../type';

export function isMeetingLink(value?: string | null): value is string {
  if (!value || !/^https?:\/\//i.test(value.trim())) return false;
  try {
    const link = new URL(value);
    return Boolean(link.hostname && !link.username && !link.password);
  } catch {
    return false;
  }
}

export function posterPath(value: string) {
  const prefix = '/api/files/';
  const name = value.startsWith(prefix) ? decodeURIComponent(value.slice(prefix.length)) : value;
  if (!name.trim() || /[/\\:]/.test(name) || name === '.' || name === '..') {
    throw new Error('Invalid poster reference.');
  }
  return `${prefix}${encodeURIComponent(name)}`;
}

export function isStoredPoster(value: unknown): value is string {
  if (typeof value !== 'string' || !/\.(png|jpe?g|pdf)$/i.test(value)) return false;
  try {
    posterPath(value);
    return true;
  } catch {
    return false;
  }
}

function readRepeatUntil(value?: string) {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  // Older Dayjs pickers serialized local midnight as UTC. Match the calendar's school date.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? undefined
    : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(date);
}

type Schedule = Pick<
  IEventAnnouncement,
  | 'repeatFrequency'
  | 'customInterval'
  | 'customIntervalCount'
  | 'customDays'
  | 'monthlyOption'
  | 'onDay'
  | 'onTheWeek'
  | 'onTheDay'
  | 'repeatUntil'
  | 'day'
>;
export function readSchedule(
  event:
    | (Schedule &
        Pick<Partial<IEventAnnouncement>, 'isRecurring' | 'recurrenceJson' | 'meetingDate'>)
    | null
): Schedule {
  if (!event?.isRecurring || !event.recurrenceJson) return event || {};
  try {
    const data: unknown = JSON.parse(event.recurrenceJson);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const fields = data as Record<string, unknown>;
    const text = (key: string) => (typeof fields[key] === 'string' ? fields[key] : undefined);
    const number = (key: string) => {
      const raw = fields[key];
      return (typeof raw === 'number' || (typeof raw === 'string' && /^\d+$/.test(raw))) &&
        Number.isSafeInteger(Number(raw))
        ? Number(raw)
        : undefined;
    };
    const repeatFrequency = text('repeatFrequency');
    const first = parseDateOnly(event.meetingDate);
    const customDays = Array.isArray(fields.customDays)
      ? fields.customDays.filter((day): day is string => typeof day === 'string')
      : [];
    // Older simple schedules inherit the original written date, independent of browser zone.
    if (repeatFrequency === 'Weekly' && !customDays.length && first) {
      customDays.push(first.locale('en').format('dddd'));
    }
    const simpleMonthly = repeatFrequency === 'Monthly' && !text('monthlyOption') && first;
    return {
      repeatFrequency,
      customInterval: text('customInterval'),
      customIntervalCount: number('customIntervalCount'),
      day: text('day'),
      customDays,
      monthlyOption: simpleMonthly ? 'onDay' : text('monthlyOption'),
      onDay: simpleMonthly ? simpleMonthly.date() : number('onDay'),
      onTheWeek: text('onTheWeek'),
      onTheDay: text('onTheDay'),
      repeatUntil: readRepeatUntil(text('repeatUntil')),
    };
  } catch {
    // Do not silently save a broken series as a one-off. The editor requires a new schedule.
    return {};
  }
}

export function writeSchedule(
  values: Omit<Schedule, 'repeatUntil'> & { repeatUntil?: dayjs.ConfigType }
) {
  const {
    repeatFrequency,
    customInterval,
    customIntervalCount,
    customDays,
    monthlyOption,
    onDay,
    onTheWeek,
    onTheDay,
    day,
    repeatUntil,
  } = values;
  return JSON.stringify({
    repeatFrequency,
    customInterval,
    customIntervalCount,
    customDays,
    monthlyOption,
    onDay,
    onTheWeek,
    onTheDay,
    day,
    repeatUntil: repeatUntil ? dayjs(repeatUntil).format('YYYY-MM-DD') : undefined,
  });
}
