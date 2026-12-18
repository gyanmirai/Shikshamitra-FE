import type { ScheduleCalendarItem } from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';

import { ANNOUNCEMENT_TIME_ZONE } from '../announcement/announcementDateTime';
import { scheduleStatusColors } from './schedulePresentation';

export function isCalendarResponse(data: unknown): data is ScheduleCalendarItem[] {
  if (!Array.isArray(data)) return false;
  const validTimeZones = new Set<string>();
  return data.every((item) => {
    if (
      !item ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      !['Meeting', 'Event'].includes(item.kind) ||
      !Object.prototype.hasOwnProperty.call(scheduleStatusColors, item.state) ||
      typeof item.canManage !== 'boolean' ||
      typeof item.recurring !== 'boolean' ||
      typeof item.allDay !== 'boolean' ||
      typeof item.timeZone !== 'string' ||
      typeof item.date?.key !== 'string' ||
      typeof item.date?.start !== 'string' ||
      typeof item.date?.end !== 'string' ||
      !dayjs(item.date.start).isValid() ||
      !dayjs(item.date.end).isValid()
    )
      return false;
    if (validTimeZones.has(item.timeZone)) return true;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: item.timeZone });
      validTimeZones.add(item.timeZone);
      return true;
    } catch {
      return false;
    }
  });
}

export function calendarOccurrenceId(item: ScheduleCalendarItem) {
  return `${item.id}:${item.date.key}`;
}

// FullCalendar's grid uses civil date/time values. Convert instants to the school time zone
// before presenting them so the date cell does not depend on the viewer's device time zone.
export function calendarEventDates(item: ScheduleCalendarItem) {
  const zone = item.allDay ? item.timeZone : ANNOUNCEMENT_TIME_ZONE;
  const format = item.allDay ? 'YYYY-MM-DD' : 'YYYY-MM-DDTHH:mm:ss';
  return {
    start: dayjs(item.date.start).tz(zone).format(format),
    end: dayjs(item.date.end).tz(zone).format(format),
  };
}

export function calendarVisibleRange(start: string, end: string) {
  return {
    from: dayjs.tz(start.slice(0, 10), ANNOUNCEMENT_TIME_ZONE).toISOString(),
    to: dayjs.tz(end.slice(0, 10), ANNOUNCEMENT_TIME_ZONE).toISOString(),
  };
}
