import type { Dayjs, ConfigType } from 'dayjs';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { formatStr } from 'src/utils/format-time';

dayjs.extend(utc);
dayjs.extend(timezone);

export const ANNOUNCEMENT_TIME_ZONE = 'Asia/Kolkata';

export const getAnnouncementCurrentMinute = () =>
  dayjs().tz(ANNOUNCEMENT_TIME_ZONE).startOf('minute');

export interface AnnouncementAcademicYearDates {
  startDate?: ConfigType;
  endDate?: ConfigType;
}

function academicCivilDate(value: ConfigType): Dayjs | undefined {
  if (value == null) return undefined;

  // The academic-year API stores school calendar days as date values, even when serialized with UTC midnight.
  const civilDay =
    typeof value === 'string' ? value.slice(0, 10) : dayjs.utc(value).format('YYYY-MM-DD');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(civilDay)) return undefined;
  const date = dayjs.tz(civilDay, ANNOUNCEMENT_TIME_ZONE);
  return date.isValid() && date.format('YYYY-MM-DD') === civilDay ? date : undefined;
}

export function getAnnouncementAcademicYearBounds(
  academicYear?: AnnouncementAcademicYearDates | null
) {
  const start = academicCivilDate(academicYear?.startDate);
  const end = academicCivilDate(academicYear?.endDate)?.endOf('day');
  return start && end && !end.isBefore(start) ? { start, end } : undefined;
}

export function getAnnouncementDueMinimum(
  bounds: ReturnType<typeof getAnnouncementAcademicYearBounds>,
  publishAt: ConfigType
) {
  if (!bounds || publishAt == null || !dayjs(publishAt).isValid()) return bounds?.start;

  const publish = dayjs(publishAt).tz(ANNOUNCEMENT_TIME_ZONE);
  if (publish.isBefore(bounds.start) || publish.isAfter(bounds.end)) return bounds.start;

  return publish.startOf('minute').add(1, 'minute');
}

export function formatAnnouncementDateTime(value: Dayjs | string | null) {
  const time = value ? dayjs(value) : null;
  return time?.isValid() ? time.tz(ANNOUNCEMENT_TIME_ZONE).format(formatStr.split.dateTime) : '—';
}

export function announcementInstant(value: Dayjs | string | null) {
  const time = value ? dayjs(value) : null;
  return time?.isValid()
    ? time.tz(ANNOUNCEMENT_TIME_ZONE).format('YYYY-MM-DDTHH:mm:ss.SSSZ')
    : null;
}
