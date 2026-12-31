import type { WorkCalendarPolicy, WorkCalendarHoliday } from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';
import {
  getHolidayToDate,
  getHolidayFromDate,
} from 'src/screens/hr/policies/holiday-overlap-utils';

import { normalizeWeeklyRule, getWeeklyOffsForRule } from './calendar-week';

export function formatBasisDays(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '-';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function numberOrNull(value: string): number | null {
  if (value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizePayrollDayCalculationType(value?: string | null): string {
  if (value === 'calendar-days') return 'total-month-days';
  if (value === 'manual') return 'manual-days';
  if (value === 'total-month-days' || value === 'manual-days' || value === 'working-days')
    return value;
  return 'working-days';
}

export function isValidManualDayCount(value: number | null): boolean {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= 31;
}

function getDateKey(value: dayjs.Dayjs): string {
  return value.format('YYYY-MM-DD');
}

function getSaturdayUnit(policy: string): number {
  if (policy === 'half-day') return 0.5;
  if (policy === 'off') return 0;
  return 1;
}

function getBaseWorkingUnit(
  date: dayjs.Dayjs,
  weeklyOffs: Set<number>,
  saturdayPolicy: string
): number {
  const day = date.day();
  if (weeklyOffs.has(day)) return 0;
  if (day === 6) return getSaturdayUnit(saturdayPolicy);
  return 1;
}

function getIncludedHolidayDateSet(
  fromDate: dayjs.Dayjs,
  toDate: dayjs.Dayjs,
  holidays: WorkCalendarHoliday[] = []
): Set<string> {
  const dates = new Set<string>();
  holidays
    .filter((holiday) => holiday.isIncluded)
    .forEach((holiday) => {
      const holidayFrom = parseDateOnly(getHolidayFromDate(holiday));
      const holidayTo = parseDateOnly(getHolidayToDate(holiday));
      if (
        !holidayFrom ||
        !holidayTo ||
        holidayTo.isBefore(fromDate, 'day') ||
        holidayFrom.isAfter(toDate, 'day')
      ) {
        return;
      }
      let cursor = holidayFrom.isBefore(fromDate, 'day') ? fromDate : holidayFrom;
      const end = holidayTo.isAfter(toDate, 'day') ? toDate : holidayTo;
      while (!cursor.isAfter(end, 'day')) {
        dates.add(getDateKey(cursor));
        cursor = cursor.add(1, 'day');
      }
    });
  return dates;
}

export function getAcademicYearMonthRanges(
  start?: string | null,
  end?: string | null
): Array<{ monthStart: dayjs.Dayjs; fromDate: dayjs.Dayjs; toDate: dayjs.Dayjs }> {
  const startDate = parseDateOnly(start);
  const endDate = parseDateOnly(end);
  if (!startDate || !endDate || endDate.isBefore(startDate, 'day')) return [];
  const ranges: Array<{ monthStart: dayjs.Dayjs; fromDate: dayjs.Dayjs; toDate: dayjs.Dayjs }> = [];
  let cursor = startDate.startOf('month');
  while (!cursor.isAfter(endDate, 'month')) {
    const fromDate = cursor.isSame(startDate, 'month') ? startDate : cursor.startOf('month');
    const toDate = cursor.isSame(endDate, 'month') ? endDate : cursor.endOf('month');
    ranges.push({ monthStart: cursor, fromDate, toDate });
    cursor = cursor.add(1, 'month');
  }
  return ranges;
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function buildManualMonthDaysMap({
  academicYearStart,
  academicYearEnd,
  existing = {},
  fallbackDays,
}: {
  academicYearStart?: string | null;
  academicYearEnd?: string | null;
  existing?: Record<string, string>;
  fallbackDays?: number | null;
}): Record<string, string> {
  return getAcademicYearMonthRanges(academicYearStart, academicYearEnd).reduce<
    Record<string, string>
  >((result, { monthStart }) => {
    const key = monthStart.format('YYYY-MM');
    result[key] = existing[key] ?? (fallbackDays == null ? '' : String(fallbackDays));
    return result;
  }, {});
}

export function payrollManualMonthDaysToMap(
  items: Array<{ year: number; month: number; manualDays: number }> = []
): Record<string, string> {
  return items.reduce<Record<string, string>>((result, item) => {
    result[getMonthKey(item.year, item.month)] = String(item.manualDays);
    return result;
  }, {});
}

export function buildCalendarDaysMap(
  academicYearStart?: string | null,
  academicYearEnd?: string | null
): Record<string, string> {
  return getAcademicYearMonthRanges(academicYearStart, academicYearEnd).reduce<
    Record<string, string>
  >((result, { monthStart, fromDate, toDate }) => {
    result[monthStart.format('YYYY-MM')] = String(toDate.diff(fromDate, 'day') + 1);
    return result;
  }, {});
}

export function buildManualMonthDaysPayload({
  academicYearStart,
  academicYearEnd,
  manualMonthDays,
}: {
  academicYearStart?: string | null;
  academicYearEnd?: string | null;
  manualMonthDays: Record<string, string>;
}): { items: Array<{ year: number; month: number; manualDays: number }>; error: string } {
  const ranges = getAcademicYearMonthRanges(academicYearStart, academicYearEnd);
  const items: Array<{ year: number; month: number; manualDays: number }> = [];
  const invalidMonth = ranges.find(({ monthStart }) => {
    const value = numberOrNull((manualMonthDays[monthStart.format('YYYY-MM')] || '').trim());
    if (!isValidManualDayCount(value)) return true;
    items.push({ year: monthStart.year(), month: monthStart.month() + 1, manualDays: value! });
    return false;
  });
  return {
    items: invalidMonth ? [] : items,
    error: invalidMonth
      ? `${invalidMonth.monthStart.format('MMM YYYY')} must use payroll basis days between 1 and 31.`
      : '',
  };
}

export function buildPayrollBasisPreviewRows({
  academicYearStart,
  academicYearEnd,
  calendar,
  dayCalculationType,
  saturdayWorkPolicy,
  manualMonthDays,
}: {
  academicYearStart?: string | null;
  academicYearEnd?: string | null;
  calendar?: WorkCalendarPolicy;
  dayCalculationType: string;
  saturdayWorkPolicy: string;
  manualMonthDays: Record<string, string>;
}): Array<{
  monthKey: string;
  monthLabel: string;
  calendarDays: number;
  workingUnits: number;
  holidayUnitsExcluded: number;
  saturdayCount: number;
  saturdayUnits: number;
  basisDays: number | null;
  source: string;
  isCurrentMonth: boolean;
}> {
  const mode = normalizePayrollDayCalculationType(dayCalculationType);
  const weeklyPattern = calendar
    ? normalizeWeeklyRule(calendar.weeklyOffPattern, calendar.customWeeklyOffs || [])
    : 'saturday_sunday';
  const weeklyOffs = new Set(getWeeklyOffsForRule(weeklyPattern, calendar?.customWeeklyOffs || []));

  return getAcademicYearMonthRanges(academicYearStart, academicYearEnd).map(
    ({ monthStart, fromDate, toDate }) => {
      const calendarDays = toDate.diff(fromDate, 'day') + 1;
      const holidayDates = getIncludedHolidayDateSet(fromDate, toDate, calendar?.holidays || []);
      let grossWorkingUnits = 0;
      let holidayUnitsExcluded = 0;
      let saturdayCount = 0;
      let saturdayUnits = 0;
      let cursor = fromDate;
      while (!cursor.isAfter(toDate, 'day')) {
        const baseUnit = getBaseWorkingUnit(cursor, weeklyOffs, saturdayWorkPolicy);
        grossWorkingUnits += baseUnit;
        if (cursor.day() === 6) {
          saturdayCount += 1;
          saturdayUnits += baseUnit;
        }
        if (baseUnit > 0 && holidayDates.has(getDateKey(cursor))) {
          holidayUnitsExcluded += baseUnit;
        }
        cursor = cursor.add(1, 'day');
      }
      const workingUnits = grossWorkingUnits - holidayUnitsExcluded;
      const monthKey = monthStart.format('YYYY-MM');
      const manualBasis = numberOrNull((manualMonthDays[monthKey] || '').trim());
      // Payroll pays a month without any working day on calendar days, so the monthly salary stays payable.
      const allHolidays = mode === 'working-days' && workingUnits <= 0;
      const basisDays =
        mode === 'total-month-days' || allHolidays
          ? calendarDays
          : mode === 'manual-days'
            ? manualBasis
            : workingUnits;
      const source =
        mode === 'total-month-days'
          ? 'Calendar days'
          : mode === 'manual-days'
            ? 'Manual month'
            : allHolidays
              ? 'Calendar days (no working days)'
              : 'Working days';

      return {
        monthKey,
        monthLabel: monthStart.format('MMM YYYY'),
        calendarDays,
        workingUnits,
        holidayUnitsExcluded,
        saturdayCount,
        saturdayUnits,
        basisDays,
        source,
        isCurrentMonth: monthStart.isSame(dayjs(), 'month'),
      };
    }
  );
}
