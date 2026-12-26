import { it, expect } from 'vitest';

import { defaultCalendarForm } from '../hr-policy-workspace.constants';
import { mergeNonOverlappingHolidayRows } from '../holiday-overlap-utils';
import { holidayRowKey } from '../hr-policy-workspace-utils';
import { buildCalendarPayload, getCalendarValidationError } from './work-calendar-draft';

it('reproduces the linked holiday calendar being submitted as a snapshot during a rename', () => {
  const draft = {
    ...defaultCalendarForm('2026-04-01'),
    name: 'Starter School Calendar renamed',
    holidaySyncMode: 'linked_with_overrides',
    holidays: [],
  };

  expect(buildCalendarPayload(draft, 'year-1')).toMatchObject({
    holidaySyncMode: 'snapshot',
    holidays: [],
  });
});

it('imports the same central holiday only once and keeps its removal on reimport', () => {
  const holiday = {
    academicYearId: 'year-1',
    date: '2026-08-10',
    fromDate: '2026-08-10',
    toDate: '2026-08-10',
    holidayName: 'Central closure',
    calendarHolidayId: 'holiday-1',
    source: 'central_calendar',
    isIncluded: true,
  };
  const first = mergeNonOverlappingHolidayRows([], [holiday], holidayRowKey);
  expect(first.addedCount).toBe(1);
  const repeated = mergeNonOverlappingHolidayRows(first.rows, [holiday], holidayRowKey);
  expect(repeated.skippedDuplicateCount).toBe(1);
  expect(repeated.rows).toHaveLength(1);
  const removed = mergeNonOverlappingHolidayRows(
    [{ ...holiday, isIncluded: false }],
    [holiday],
    holidayRowKey
  );
  expect(removed.rows).toHaveLength(1);
  expect(removed.rows[0].isIncluded).toBe(false);
});

it('rejects a calendar whose end date precedes its start date', () => {
  const draft = {
    ...defaultCalendarForm('2026-09-01'),
    name: 'Invalid calendar',
    effectiveTo: '2026-08-31',
  };
  expect(getCalendarValidationError(draft, {
    id: 'year-1',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
  })).toContain('Effective to must be on or after effective from');
});
