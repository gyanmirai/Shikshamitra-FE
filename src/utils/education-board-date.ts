import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

import { toDateOnly } from './date-only';

dayjs.extend(utc);
dayjs.extend(timezone);

export function normalizeEducationBoardDate(value?: string | null): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return toDateOnly(value);

  // Older APIs returned UTC instants representing school-local midnight.
  const date = dayjs.utc(value).tz('Asia/Kolkata');
  return date.isValid() ? toDateOnly(date) : '';
}

export function serializeEducationBoardDate(value: Dayjs | null): string {
  const date = toDateOnly(value);
  return date ? `${date}T00:00:00.000Z` : '';
}
