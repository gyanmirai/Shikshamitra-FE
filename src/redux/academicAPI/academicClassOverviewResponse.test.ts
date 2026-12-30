import { it, expect, describe } from 'vitest';

import { parseAcademicClassOverviewResponse } from './academicClassOverviewResponse';

const row = {
  standardId: 'class-a',
  standardName: 'Class A',
  divisionId: 'division-a',
  divisionName: 'A',
  teacherMapped: true,
  enrolledStudents: 17,
  recordedProgress: 25.5,
  recordedProgressRecordCount: 12,
  savedTimetables: 1,
  weeklyEntries: 30,
  savedLessonPlans: 3,
  publishedTaskSchedules: 2,
  submissionsWithoutRecordedReview: null,
  uncoveredPeriods: 0,
  missingLessonLogs: 1,
  overdueLessonPlans: 2,
  marksAwaitingReview: null,
};

const overview = {
  asOfDate: '2026-10-29',
  weekStart: '2026-10-26',
  weekEnd: '2026-11-01',
  rows: [row],
};

describe('Academic class overview response', () => {
  it('preserves actual zeros, weighted progress inputs and unavailable metrics', () => {
    expect(parseAcademicClassOverviewResponse(overview)).toEqual(overview);
  });

  it('accepts an empty authorized scope and strips unknown response fields', () => {
    expect(parseAcademicClassOverviewResponse({ ...overview, rows: [] })?.rows).toEqual([]);
    expect(parseAcademicClassOverviewResponse({
      ...overview, privateValue: 'unused', rows: [{ ...row, privateValue: 'unused' }],
    })).toEqual(overview);
  });

  it.each([
    { ...row, standardId: '' },
    { ...row, weeklyEntries: -1 },
    { ...row, savedLessonPlans: 2.5 },
    { ...row, recordedProgress: 101 },
    { ...row, recordedProgress: undefined },
    { ...row, teacherMapped: 'yes' },
  ])('rejects invalid or missing metrics instead of fabricating defaults', (invalidRow) => {
    expect(parseAcademicClassOverviewResponse({ ...overview, rows: [invalidRow] })).toBeNull();
  });

  it('rejects conflicting identifiers and invalid dates', () => {
    expect(parseAcademicClassOverviewResponse({ ...overview, rows: [row, row] })).toBeNull();
    expect(parseAcademicClassOverviewResponse({ ...overview,
      rows: [row, { ...row, divisionId: 'division-b', standardName: 'Other class' }],
    })).toBeNull();
    expect(parseAcademicClassOverviewResponse({ ...overview, asOfDate: '2026-02-30' })).toBeNull();
  });
});
