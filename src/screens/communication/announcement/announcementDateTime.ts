import type { Dayjs, ConfigType } from 'dayjs';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export const ANNOUNCEMENT_TIME_ZONE = 'Asia/Kolkata';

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

export const formatAnnouncementDateTime = (value: Dayjs | string | null) =>
  value ? dayjs(value).tz(ANNOUNCEMENT_TIME_ZONE).format('DD/MM/YYYY HH:mm') : '—';

export function announcementInstant(value: Dayjs | string | null) {
  return value && dayjs(value).isValid() ? dayjs(value).toISOString() : null;
}
