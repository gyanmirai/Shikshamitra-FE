import type { AcademicYear } from 'src/types/school';

import dayjs from 'dayjs';

export function parseApiDateWithoutTimezoneShift(input: string): dayjs.Dayjs {
  const dateOnly = String(input || '').slice(0, 10);
  return dayjs(dateOnly || input);
}

export function formatLeaveCalendarDateForPayload(date: dayjs.Dayjs | null): string {
  return date?.isValid() ? date.format('YYYY-MM-DD') : '';
}

export function formatLeaveCalendarDateForDisplay(
  input: string | null | undefined,
  outputFormat = 'DD-MM-YYYY'
): string {
  if (!input) {
    return '-';
  }

  const parsed = parseApiDateWithoutTimezoneShift(String(input));
  return parsed.isValid() ? parsed.format(outputFormat) : '-';
}

export function resolveAcademicYearIdForLeaveDate(
  leaveStartDate: dayjs.Dayjs | null,
  academicYears: AcademicYear[],
  fallbackAcademicYearId?: string
): string | undefined {
  if (!leaveStartDate || !leaveStartDate.isValid()) {
    return fallbackAcademicYearId;
  }

  const selectedDate = dayjs(leaveStartDate.format('YYYY-MM-DD'));

  const matched = academicYears.find((year) => {
    const yearStart = parseApiDateWithoutTimezoneShift(year.startDate).startOf('day');
    const yearEnd = parseApiDateWithoutTimezoneShift(year.endDate).endOf('day');

    return (
      selectedDate.valueOf() >= yearStart.valueOf() && selectedDate.valueOf() <= yearEnd.valueOf()
    );
  });

  return matched?.id || fallbackAcademicYearId;
}

export function isDateWithinAcademicYear(
  date: dayjs.Dayjs | null,
  academicYear?: Pick<AcademicYear, 'startDate' | 'endDate'> | null
): boolean {
  if (!date || !date.isValid() || !academicYear?.startDate || !academicYear?.endDate) {
    return false;
  }

  const normalizedDate = dayjs(date.format('YYYY-MM-DD'));
  const yearStart = parseApiDateWithoutTimezoneShift(academicYear.startDate).startOf('day');
  const yearEnd = parseApiDateWithoutTimezoneShift(academicYear.endDate).endOf('day');

  return (
    normalizedDate.valueOf() >= yearStart.valueOf() && normalizedDate.valueOf() <= yearEnd.valueOf()
  );
}

export function getAcademicYearStartMonth(academicYearStartDate?: string): dayjs.Dayjs | null {
  if (!academicYearStartDate) {
    return null;
  }

  const start = parseApiDateWithoutTimezoneShift(academicYearStartDate);
  return start.isValid() ? start.startOf('month') : null;
}

export function shouldDisableMonthBeforeAcademicYearStart(
  candidateMonth: dayjs.Dayjs,
  academicYearStartDate?: string
): boolean {
  const startMonth = getAcademicYearStartMonth(academicYearStartDate);

  if (!startMonth || !candidateMonth?.isValid()) {
    return false;
  }

  if (candidateMonth.year() !== startMonth.year()) {
    return false;
  }

  return candidateMonth.month() < startMonth.month();
}
