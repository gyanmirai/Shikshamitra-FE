import type { AcademicClassOverviewRow } from 'src/redux/academicAPI/academicInsightsTypes';

import { it, expect, describe } from 'vitest';

import { groupMetric, noRecordedReview, groupBalancedRows, getBalancedOverview } from './academic-balanced-model';

import type { AcademicInsightsDisplayArea } from '../insights/academic-insights-model';

const row = (divisionId: string, overrides: Partial<AcademicClassOverviewRow> = {}): AcademicClassOverviewRow => ({
  standardId: 'class6', standardName: 'Class 6', divisionId, divisionName: divisionId,
  teacherMapped: true, enrolledStudents: 0, recordedProgress: null, recordedProgressRecordCount: 0,
  savedTimetables: null, weeklyEntries: null, savedLessonPlans: null, publishedTaskSchedules: null,
  submissionsWithoutRecordedReview: null, uncoveredPeriods: null, missingLessonLogs: null,
  overdueLessonPlans: null, marksAwaitingReview: null, ...overrides,
});

const area = (key: AcademicInsightsDisplayArea['area']['key']): AcademicInsightsDisplayArea => ({
  area: { key, title: key, icon: 'mdi:book', links: [] },
  links: [],
  section: { key, status: 'ready', summary: '', metrics: [], series: [], items: [] },
});

describe('balanced academic dashboard model', () => {
  it('summarizes authoritative headline counts and preserves permission-filtered groups', () => {
    const classrooms = area('classrooms');
    classrooms.section.metrics = [
      { key: 'divisions', label: 'Divisions', value: 7 },
      { key: 'mapped', label: 'Mapped', value: 6 },
    ];
    const timetable = area('timetable');
    timetable.section.metrics = [{ key: 'timetables', label: 'Timetables', value: 2 }];
    timetable.section.series = [{ name: 'periods', points: [
      { key: 'a', label: 'Monday', value: 4, x: 1 },
      { key: 'b', label: 'Tuesday', value: 3, x: 2 },
    ] }];
    const metrics = getBalancedOverview([classrooms, timetable]);
    expect(metrics.map(({ key, value }) => [key, value])).toEqual([
      ['mapped', 6], ['timetables', 2], ['weekly-entries', 7],
    ]);
    expect(metrics[0].denominator).toBe(7);
    expect(getBalancedOverview([{ ...classrooms, section: { ...classrooms.section, status: 'error' } }])[0].value).toBeNull();
  });

  it('switches to authorized division groups only when a class is selected', () => {
    const rows = [row('A'), row('B'), row('C', { standardId: 'class7', standardName: 'Class 7' })];
    expect(groupBalancedRows(rows, '').map((group) => group.label)).toEqual(['Class 6', 'Class 7']);
    expect(groupBalancedRows(rows.slice(0, 2), 'class6').map((group) => group.label)).toEqual(['A', 'B']);
  });

  it('weights recorded progress and preserves both genuine zeroes and unknown counts', () => {
    const rows = [row('A', { recordedProgress: 90, recordedProgressRecordCount: 1, enrolledStudents: 4 }),
      row('B', { recordedProgress: 50, recordedProgressRecordCount: 3, enrolledStudents: 0 }),
      row('C')];
    expect(groupMetric(rows, 'recordedProgress')).toBe(60);
    expect(groupMetric(rows, 'enrolledStudents')).toBe(4);
    expect(groupMetric([row('A', { enrolledStudents: 0 })], 'enrolledStudents')).toBe(0);
    expect(groupMetric([row('A'), row('B', { enrolledStudents: null })], 'enrolledStudents')).toBeNull();
    expect(groupMetric([row('A', { recordedProgressRecordCount: null }), rows[0]], 'recordedProgress')).toBeNull();
    expect(groupMetric([row('A')], 'recordedProgress')).toBeNull();
  });

  it('uses the recorded-review count without inferring pending evaluations', () => {
    const evaluation = area('evaluation');
    evaluation.section.metrics = [{ key: 'submissions', label: 'Received submissions', value: 10 }];
    evaluation.section.series = [{ name: 'review', points: [{ key: 'no-recorded-review', label: 'No recorded review', value: 3 }] }];
    expect(noRecordedReview(evaluation)).toBe(3);
    expect(noRecordedReview({ ...evaluation, section: { ...evaluation.section, status: 'error' } })).toBeNull();
    evaluation.section.series = [{ name: 'review', points: [{ key: 'reviewed', label: 'Recorded review', value: 10 }] }];
    expect(noRecordedReview(evaluation)).toBe(0);
  });
});
