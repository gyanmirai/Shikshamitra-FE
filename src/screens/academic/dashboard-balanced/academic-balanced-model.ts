import type { AcademicClassOverviewRow, AcademicInsightsSectionKey } from 'src/redux/academicAPI/academicInsightsTypes';

import { GlobalIcons } from 'src/utils/icons';

import { isFiniteValue } from '../insights/components/visualization-data';
import { getTimetableDays } from '../dashboard-design/academic-design-model';

import type { AcademicDesignMetric } from '../dashboard-design/academic-design-model';
import type { AcademicInsightsDisplayArea } from '../insights/academic-insights-model';

export type BalancedAreas = AcademicInsightsDisplayArea[];

export type BalancedMetricKey =
  | 'enrolledStudents'
  | 'recordedProgress'
  | 'weeklyEntries'
  | 'savedLessonPlans'
  | 'publishedTaskSchedules'
  | 'submissionsWithoutRecordedReview'
  | 'uncoveredPeriods'
  | 'missingLessonLogs'
  | 'overdueLessonPlans'
  | 'marksAwaitingReview';

export const findBalancedArea = (areas: BalancedAreas, key: AcademicInsightsSectionKey) =>
  areas.find((entry) => entry.area.key === key);

export function balancedMetric(entry: AcademicInsightsDisplayArea | undefined, key: string): number | null {
  if (!entry || !['ready', 'empty'].includes(entry.section.status)) return null;
  const value = entry.section.metrics.find((metric) => metric.key === key)?.value;
  return isFiniteValue(value) ? value : null;
}

export const getWeeklyEntries = (entry: AcademicInsightsDisplayArea | undefined) =>
  entry && ['ready', 'empty'].includes(entry.section.status) ? getTimetableDays(entry.section).total : null;

export function noRecordedReview(entry: AcademicInsightsDisplayArea | undefined): number | null {
  if (!entry || !['ready', 'empty'].includes(entry.section.status)) return null;
  const count = entry.section.series.flatMap((series) => series.points).find((point) => point.key === 'no-recorded-review')?.value;
  if (isFiniteValue(count)) return count;
  const total = balancedMetric(entry, 'submissions');
  const reviewed = entry.section.series.flatMap((series) => series.points).find((point) => point.key === 'reviewed')?.value;
  return total === 0 || (isFiniteValue(total) && reviewed === total) ? 0 : null;
}

export function getBalancedOverview(areas: BalancedAreas): AcademicDesignMetric[] {
  const classrooms = findBalancedArea(areas, 'classrooms');
  const curriculum = findBalancedArea(areas, 'curriculum');
  const timetable = findBalancedArea(areas, 'timetable');
  return [
    ...(classrooms ? [{
      key: 'mapped', label: 'Mapped divisions', value: balancedMetric(classrooms, 'mapped'),
      denominator: balancedMetric(classrooms, 'divisions'), icon: GlobalIcons.family,
      caption: 'Divisions with a recorded class teacher assignment in the selected academic scope.',
    }] : []),
    ...(curriculum ? [{
      key: 'recorded-progress', label: 'Syllabus progress', value: balancedMetric(curriculum, 'recorded-progress'),
      unit: '%', icon: GlobalIcons.notebook, caption: 'Average recorded chapter progress in the selected academic scope.',
    }] : []),
    ...(timetable ? [{
      key: 'timetables', label: 'Saved timetables', value: balancedMetric(timetable, 'timetables'),
      icon: GlobalIcons.calendar, caption: 'Saved timetable records in the selected academic scope.',
    }, {
      key: 'weekly-entries', label: 'Weekly entries', value: getWeeklyEntries(timetable),
      icon: GlobalIcons.documentIcon, caption: 'Recorded timetable period entries grouped by school day.',
    }] : []),
  ];
}

export type BalancedRowGroup = { id: string; label: string; rows: AcademicClassOverviewRow[] };

export function groupBalancedRows(
  rows: readonly AcademicClassOverviewRow[],
  standardId: string
): BalancedRowGroup[] {
  const groups = new Map<string, BalancedRowGroup>();
  rows.forEach((row) => {
    const id = standardId ? row.divisionId : row.standardId;
    const label = standardId ? row.divisionName : row.standardName;
    const existing = groups.get(id);
    if (existing) existing.rows.push(row);
    else groups.set(id, { id, label, rows: [row] });
  });
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export function groupMetric(rows: readonly AcademicClassOverviewRow[], key: BalancedMetricKey): number | null {
  if (!rows.length) return null;
  if (key === 'recordedProgress') {
    // A class average must be weighted by actual chapter-progress record counts.
    // A zero record count is an empty sample, not missing information.
    if (rows.some((row) => !isFiniteValue(row.recordedProgressRecordCount) ||
      (row.recordedProgressRecordCount > 0 && !isFiniteValue(row.recordedProgress)))) return null;
    const count = rows.reduce((sum, row) => sum + (row.recordedProgressRecordCount ?? 0), 0);
    return count ? rows.reduce((sum, row) =>
      sum + (row.recordedProgress ?? 0) * (row.recordedProgressRecordCount ?? 0), 0) / count : null;
  }
  const values = rows.map((row) => row[key]);
  return values.every(isFiniteValue) ? values.reduce((sum, value) => sum + value, 0) : null;
}
