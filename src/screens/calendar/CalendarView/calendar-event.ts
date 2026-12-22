import type { Palette } from '@mui/material/styles';
import type { CalendarViewItem } from 'src/redux/calendar/calendarApi';

import dayjs from 'dayjs';
import { toDateOnly } from 'src/utils/date-only';
import { getContrastRatio } from '@mui/material/styles';
import { calendarRowId } from 'src/redux/calendar/calendarApi';

const isHolidayItem = (item: CalendarViewItem) =>
  item.calendarItemType === 1 || item.calendarItemType === 'Holiday';

const buildCalendarDate = (date?: string, time?: string) => {
  if (!date || !time) {
    return date;
  }

  const datePart = date.split('T')[0];
  if (!datePart || !/^\d{1,2}:\d{2}/.test(time)) {
    return date;
  }

  return `${datePart}T${time.replace(/^(\d):/, '0$1:')}`;
};

export function toCalendarEvent(item: CalendarViewItem, palette: Palette) {
  const holiday = isHolidayItem(item);
  const fallback = holiday ? palette.error.main : palette.success.main;
  const color =
    item.color && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(item.color) ? item.color : fallback;
  const { white, black } = palette.common;

  // FullCalendar treats top-level startTime and endTime as a repeating schedule.
  // It also expects an exclusive all-day end. Keep the original item for the dialog.
  return {
    id: calendarRowId(item),
    title: item.title,
    start: holiday ? toDateOnly(item.startDate) : buildCalendarDate(item.startDate, item.startTime),
    end: holiday
      ? dayjs(toDateOnly(item.endDate)).add(1, 'day').format('YYYY-MM-DD')
      : buildCalendarDate(item.endDate, item.endTime),
    allDay: holiday,
    color,
    textColor: getContrastRatio(color, white) >= 4.5 ? white : black,
  };
}
