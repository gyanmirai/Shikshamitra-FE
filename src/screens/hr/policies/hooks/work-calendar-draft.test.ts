import { it, expect, describe } from 'vitest';

import { defaultCalendarForm } from '../hr-policy-workspace.constants';
import {
  toggleSchoolHoliday,
  buildCalendarPayload,
  getCalendarHolidayRows,
  setFollowsSchoolCalendar,
  getCalendarValidationError,
} from './work-calendar-draft';

import type { WorkCalendarForm } from '../types/hr-policy-workspace.types';

const year = { id: 'year-1', startDate: '2026-04-01', endDate: '2027-03-31' };
const holiday = {
  academicYearId: year.id,
  date: '2026-10-20',
  fromDate: '2026-10-20',
  toDate: '2026-10-22',
  holidayName: 'School break',
  source: 'manual',
  isIncluded: true,
};
const form: WorkCalendarForm = { ...defaultCalendarForm(year.startDate), name: '  Calendar  ', holidays: [holiday] };

describe('Work calendar draft', () => {
  it('requires an academic year and preserves inclusive holiday ranges and the saved holiday source', () => {
    expect(buildCalendarPayload(form)).toBeNull();
    expect(getCalendarValidationError(form, year)).toBe('');
    expect(buildCalendarPayload(form, year.id)).toMatchObject({
      name: 'Calendar',
      academicYearId: year.id,
      holidaySyncMode: 'linked_with_overrides',
      holidays: [{ ...holiday, dayCount: 3 }],
    });
    ['snapshot', 'independent'].forEach((holidaySyncMode) =>
      expect(buildCalendarPayload({ ...form, holidaySyncMode }, year.id)).toMatchObject({
        holidaySyncMode,
      })
    );
  });

  it('rejects a holiday outside either the policy range or the selected year', () => {
    expect(getCalendarValidationError({ ...form, effectiveTo: '2026-10-21' }, year)).toContain(
      'effective date range'
    );
    expect(getCalendarValidationError(form, { ...year, endDate: '2026-10-21' })).toContain(
      'selected academic year'
    );
  });

  it('stores only the changes a linked calendar makes to the school holidays', () => {
    const school = ['diwali', 'holi'].map((id) => ({
      ...holiday,
      calendarHolidayId: id,
      holidayName: id,
      source: 'central_calendar',
    }));
    const names = (value: WorkCalendarForm) =>
      getCalendarHolidayRows(value, school).map((row) => [row.holiday.holidayName, row.holiday.isIncluded]);

    expect(names(form)).toEqual([['School break', true], ['diwali', true], ['holi', true]]);
    const removed = toggleSchoolHoliday(form, getCalendarHolidayRows(form, school)[1]);
    expect(buildCalendarPayload(removed, year.id)?.holidays).toMatchObject([
      { holidayName: 'School break', isIncluded: true },
      { calendarHolidayId: 'diwali', isIncluded: false },
    ]);
    expect(names(removed)).toEqual([['School break', true], ['diwali', false], ['holi', true]]);
    // Outside the calendar's dates a removed school holiday must not block saving.
    expect(
      getCalendarValidationError(
        { ...removed, holidays: removed.holidays.slice(1), effectiveTo: '2026-09-30' },
        year
      )
    ).toBe('');
    expect(toggleSchoolHoliday(removed, getCalendarHolidayRows(removed, school)[1])).toEqual(form);

    const fixed = setFollowsSchoolCalendar(removed, false, school);
    expect(fixed.holidaySyncMode).toBe('snapshot');
    expect(fixed.holidays).toHaveLength(3);
    expect(names(fixed)).toEqual(names(removed));
    expect(setFollowsSchoolCalendar(fixed, true, school)).toEqual(removed);
  });

  it('requires a custom week to include both working and nonworking days', () => {
    const custom = { ...form, weeklyOffPattern: 'custom' };
    expect(getCalendarValidationError(custom, year)).toContain('weekly off day');
    expect(
      getCalendarValidationError({ ...custom, customWeeklyOffs: [0, 1, 2, 3, 4, 5, 6] }, year)
    ).toContain('working day');
  });
});
