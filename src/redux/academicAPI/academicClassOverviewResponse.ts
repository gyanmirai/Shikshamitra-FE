import type { AcademicClassOverviewRow, AcademicClassOverviewResponse } from './academicInsightsTypes';

const countFields = [
  'enrolledStudents',
  'recordedProgressRecordCount',
  'savedTimetables',
  'weeklyEntries',
  'savedLessonPlans',
  'publishedTaskSchedules',
  'submissionsWithoutRecordedReview',
  'uncoveredPeriods',
  'missingLessonLogs',
  'overdueLessonPlans',
  'marksAwaitingReview',
] as const;

const textFields = ['standardId', 'standardName', 'divisionId', 'divisionName'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};

const isCount = (value: unknown) =>
  value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
const isNonEmptyText = (value: unknown) => typeof value === 'string' && Boolean(value.trim());

function isOverviewRow(value: unknown): value is AcademicClassOverviewRow {
  if (!isRecord(value)) return false;
  const { recordedProgress, teacherMapped } = value;
  return textFields.every((field) => isNonEmptyText(value[field])) &&
    countFields.every((field) => isCount(value[field])) &&
    (teacherMapped === null || typeof teacherMapped === 'boolean') &&
    (recordedProgress === null ||
      (typeof recordedProgress === 'number' && Number.isFinite(recordedProgress) &&
        recordedProgress >= 0 && recordedProgress <= 100));
}

export function parseAcademicClassOverviewResponse(value: unknown): AcademicClassOverviewResponse | null {
  if (!isRecord(value) || !isDate(value.asOfDate) || !isDate(value.weekStart) ||
      !isDate(value.weekEnd) || value.weekStart > value.weekEnd ||
      !Array.isArray(value.rows) || !value.rows.every(isOverviewRow)) return null;

  const names = new Map<string, string>();
  const divisions = new Set<string>();
  const hasConflicts = value.rows.some((row) => {
    if (divisions.has(row.divisionId) ||
        (names.has(row.standardId) && names.get(row.standardId) !== row.standardName)) return true;
    divisions.add(row.divisionId);
    names.set(row.standardId, row.standardName);
    return false;
  });
  if (hasConflicts) return null;

  return {
    asOfDate: value.asOfDate,
    weekStart: value.weekStart,
    weekEnd: value.weekEnd,
    rows: value.rows.map(({
      standardId, standardName, divisionId, divisionName, teacherMapped, enrolledStudents,
      recordedProgress, recordedProgressRecordCount, savedTimetables, weeklyEntries, savedLessonPlans,
      publishedTaskSchedules, submissionsWithoutRecordedReview, uncoveredPeriods, missingLessonLogs,
      overdueLessonPlans, marksAwaitingReview,
    }) => ({
      standardId, standardName, divisionId, divisionName, teacherMapped, enrolledStudents,
      recordedProgress, recordedProgressRecordCount, savedTimetables, weeklyEntries, savedLessonPlans,
      publishedTaskSchedules, submissionsWithoutRecordedReview, uncoveredPeriods, missingLessonLogs,
      overdueLessonPlans, marksAwaitingReview,
    })),
  };
}
