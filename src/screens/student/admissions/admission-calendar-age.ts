import type { Dayjs } from 'dayjs';

import { toDateOnly, parseDateOnly } from 'src/utils/date-only';

export function parseAdmissionCalendarDate(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return null;
  const date = parseDateOnly(value);
  return date?.format('YYYY-MM-DD') === toDateOnly(value) ? date : null;
}

export function getCompletedAdmissionAgeMonths(birth: Dayjs, cutoff: Dayjs) {
  const months = (cutoff.year() - birth.year()) * 12 + cutoff.month() - birth.month();
  return birth.add(months, 'month').isAfter(cutoff, 'day') ? months - 1 : months;
}
