import dayjs from 'dayjs';
import { toDateOnly } from 'src/utils/date-only';

// Older ordinary events can carry date-only boundaries with separate clocks.
const dateBoundary = /^\d{4}-\d{2}-\d{2}(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

export function usesSeparateClocks(start?: string | null, end?: string | null) {
  return dateBoundary.test(start ?? '') && dateBoundary.test(end ?? '');
}

type EventDates = {
  meetingDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

export function eventDisplayDates<T extends EventDates>(event: T): T {
  if (!event.meetingDate && !usesSeparateClocks(event.startDate, event.endDate)) return event;
  return {
    ...event,
    startDate: toDateOnly(event.meetingDate || event.startDate),
    endDate: toDateOnly(event.meetingDate || event.endDate),
  };
}

export function eventPickerDate(
  date: string,
  clock: string | dayjs.Dayjs | null,
  separate: boolean
) {
  if (!separate || !clock) return dayjs(date);
  const time = dayjs.isDayjs(clock) ? clock.format('HH:mm') : clock.replace(/^(\d):/, '0$1:');
  return dayjs(`${toDateOnly(date)}T${time}`);
}
