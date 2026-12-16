import { it, expect, describe } from 'vitest';

import { defaultCalendarForm } from '../hr-policy-workspace.constants';
import { buildCalendarPayload, getCalendarValidationError } from './work-calendar-draft';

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
const form = { ...defaultCalendarForm(year.startDate), name: '  Calendar  ', holidays: [holiday] };

describe('Work calendar draft', () => {
  it('requires an academic year and preserves inclusive holiday ranges in snapshots', () => {
    expect(buildCalendarPayload(form)).toBeNull();
    expect(getCalendarValidationError(form, year)).toBe('');
    expect(buildCalendarPayload(form, year.id)).toMatchObject({
      name: 'Calendar',
      academicYearId: year.id,
      holidaySyncMode: 'snapshot',
      holidays: [{ ...holiday, dayCount: 3 }],
    });
  });

  it('rejects a holiday outside either the policy range or the selected year', () => {
    expect(getCalendarValidationError({ ...form, effectiveTo: '2026-10-21' }, year)).toContain(
      'effective date range'
    );
    expect(getCalendarValidationError(form, { ...year, endDate: '2026-10-21' })).toContain(
      'selected academic year'
    );
  });

  it('requires a custom week to include both working and nonworking days', () => {
    const custom = { ...form, weeklyOffPattern: 'custom' };
    expect(getCalendarValidationError(custom, year)).toContain('weekly off day');
    expect(
      getCalendarValidationError({ ...custom, customWeeklyOffs: [0, 1, 2, 3, 4, 5, 6] }, year)
    ).toContain('working day');
  });
});
