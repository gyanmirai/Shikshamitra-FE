import type {
  WorkCalendarHoliday,
  CreateUpdateWorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { toDateOnly } from 'src/utils/date-only';
import {
  getHolidayToDate,
  getHolidayFromDate,
} from 'src/screens/hr/policies/holiday-overlap-utils';

import { FIXED_HOLIDAYS, LINKED_HOLIDAYS } from '../hr-policy-workspace.constants';
import {
  sortWeekDays,
  getHolidayDayCount,
  toApiWeeklyPattern,
  getWeeklyOffsForRule,
  getHolidayAcademicYearValidationError,
} from '../hr-policy-workspace-utils';

import type { WorkCalendarForm } from '../types/hr-policy-workspace.types';

export type CalendarYear = {
  id?: string;
  startDate?: string | null;
  endDate?: string | null;
};

/** A holiday the calendar shows. Holidays that come live from the school calendar have no saved row. */
export type CalendarHolidayRow = { holiday: WorkCalendarHoliday; savedIndex: number | null };

export const followsSchoolCalendar = (holidaySyncMode?: string | null) =>
  holidaySyncMode === LINKED_HOLIDAYS;

/** Saved rows first, so their positions match the form, then the school holidays a linked calendar adds. */
export function getCalendarHolidayRows(
  calendar: { holidaySyncMode?: string | null; holidays?: WorkCalendarHoliday[] | null },
  schoolHolidays: WorkCalendarHoliday[]
): CalendarHolidayRow[] {
  const saved = calendar.holidays ?? [];
  const rows: CalendarHolidayRow[] = saved.map((holiday, savedIndex) => ({ holiday, savedIndex }));
  if (!followsSchoolCalendar(calendar.holidaySyncMode)) return rows;
  const changed = new Set(saved.map((holiday) => holiday.calendarHolidayId).filter(Boolean));
  return rows.concat(
    schoolHolidays
      .filter((holiday) => !changed.has(holiday.calendarHolidayId))
      .map((holiday) => ({ holiday, savedIndex: null }))
  );
}

/** Removes a school holiday from the calendar, or puts a removed one back. */
export function toggleSchoolHoliday(
  form: WorkCalendarForm,
  { holiday, savedIndex }: CalendarHolidayRow
): WorkCalendarForm {
  const toggled = { ...holiday, isIncluded: !holiday.isIncluded };
  if (savedIndex === null) return { ...form, holidays: [...form.holidays, toggled] };
  // Following the school again needs no saved row.
  const restoresLink = followsSchoolCalendar(form.holidaySyncMode) && toggled.isIncluded;
  return {
    ...form,
    holidays: restoresLink
      ? form.holidays.filter((_, index) => index !== savedIndex)
      : form.holidays.map((item, index) => (index === savedIndex ? toggled : item)),
  };
}

/** Keeps the calendar's own holidays and removals when it starts or stops following the school calendar. */
export function setFollowsSchoolCalendar(
  form: WorkCalendarForm,
  follow: boolean,
  schoolHolidays: WorkCalendarHoliday[]
): WorkCalendarForm {
  if (follow === followsSchoolCalendar(form.holidaySyncMode)) return form;
  return follow
    ? {
        ...form,
        holidaySyncMode: LINKED_HOLIDAYS,
        holidays: form.holidays.filter((item) => !item.calendarHolidayId || !item.isIncluded),
      }
    : {
        ...form,
        holidaySyncMode: FIXED_HOLIDAYS,
        holidays: getCalendarHolidayRows(form, schoolHolidays).map((row) => row.holiday),
      };
}

export function buildCalendarPayload(
  calendarForm: WorkCalendarForm,
  academicYearId?: string
): CreateUpdateWorkCalendarPolicy | null {
  if (!academicYearId) return null;
  const customWeeklyOffs = sortWeekDays(calendarForm.customWeeklyOffs);
  const weeklyOffs = getWeeklyOffsForRule(calendarForm.weeklyOffPattern, customWeeklyOffs);
  return {
    academicYearId,
    name: calendarForm.name.trim(),
    status: calendarForm.status,
    effectiveFrom: calendarForm.effectiveFrom,
    effectiveTo: calendarForm.effectiveTo || null,
    weeklyOffPattern: toApiWeeklyPattern(calendarForm.weeklyOffPattern),
    customWeeklyOffs: weeklyOffs,
    holidaySyncMode: calendarForm.holidaySyncMode,
    holidays: calendarForm.holidays.map((holiday) => ({
      ...holiday,
      academicYearId,
      date: toDateOnly(getHolidayFromDate(holiday)),
      fromDate: toDateOnly(getHolidayFromDate(holiday)),
      toDate: toDateOnly(getHolidayToDate(holiday)),
      dayCount: getHolidayDayCount(holiday),
    })),
  };
}

function isValidCalendarHoliday(holiday: WorkCalendarHoliday, calendarForm: WorkCalendarForm) {
  if (!holiday.holidayName.trim() || !getHolidayFromDate(holiday) || !getHolidayToDate(holiday))
    return false;
  const from = toDateOnly(getHolidayFromDate(holiday));
  const to = toDateOnly(getHolidayToDate(holiday));
  const rangeFrom = calendarForm.effectiveFrom;
  const rangeTo = calendarForm.effectiveTo;
  const fromD = dayjs(from);
  const toD = dayjs(to);
  if (!fromD.isValid() || !toD.isValid() || toD.isBefore(fromD, 'day')) return false;
  if (rangeFrom && fromD.isBefore(dayjs(rangeFrom), 'day')) return false;
  if (rangeTo && toD.isAfter(dayjs(rangeTo), 'day')) return false;
  return true;
}

export function getCalendarValidationError(
  calendarForm: WorkCalendarForm,
  currentYear?: CalendarYear | null
) {
  if (
    !currentYear?.id ||
    !calendarForm.name.trim() ||
    !calendarForm.effectiveFrom ||
    !calendarForm.weeklyOffPattern
  ) {
    return 'Name, effective from, and weekly rule are required.';
  }
  if (
    calendarForm.effectiveTo &&
    dayjs(calendarForm.effectiveTo).isBefore(dayjs(calendarForm.effectiveFrom), 'day')
  ) {
    return 'Effective to must be on or after effective from.';
  }
  const policyDates = [calendarForm.effectiveFrom, calendarForm.effectiveTo].filter(Boolean);
  if (
    policyDates.some((date) => {
      const year = dayjs(date).year();
      return year < 1900 || year > 2100;
    })
  ) {
    return 'Please enter a valid year between 1900 and 2100.';
  }
  const customWeeklyOffs = sortWeekDays(calendarForm.customWeeklyOffs);
  const weeklyOffs = getWeeklyOffsForRule(calendarForm.weeklyOffPattern, customWeeklyOffs);
  if (calendarForm.weeklyOffPattern === 'custom' && weeklyOffs.length === 0) {
    return 'Select at least one weekly off day for a custom weekly rule.';
  }
  if (calendarForm.weeklyOffPattern === 'custom' && weeklyOffs.length >= 7) {
    return 'Select at least one working day. A work calendar cannot mark all seven days as weekly offs.';
  }
  // A removed holiday only records that the calendar skips it, so its dates may fall outside the range.
  const included = calendarForm.holidays.filter((holiday) => holiday.isIncluded);
  if (!included.every((holiday) => isValidCalendarHoliday(holiday, calendarForm))) {
    return 'All finalized holidays need a name, valid date range, and must stay inside the work calendar effective date range.';
  }
  return getHolidayAcademicYearValidationError(
    included,
    currentYear?.startDate,
    currentYear?.endDate
  );
}
