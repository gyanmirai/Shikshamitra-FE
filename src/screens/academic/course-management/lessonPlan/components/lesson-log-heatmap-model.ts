import type {
  LessonLogHeatmapRow,
  LessonLogHeatmapPeriod,
} from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

export type HeatmapStatus = LessonLogHeatmapPeriod['status'];

export const heatmapStatuses = {
  logged: { title: 'Logged', tone: 'success' },
  missing: { title: 'Missing', tone: 'error' },
  excused: { title: 'Excused', tone: 'info' },
  upcoming: { title: 'Upcoming', tone: 'default' },
  unavailable: { title: 'Coverage unresolved', tone: 'default' },
} as const satisfies Record<HeatmapStatus, { title: string; tone: string }>;

export const heatmapStatusKeys = Object.keys(heatmapStatuses) as HeatmapStatus[];

export const hasUnspecifiedLeave = (row: LessonLogHeatmapRow) =>
  row.hasUnspecifiedHalfDayLeave ?? row.approvedHalfDayLeave;

export function summarizeHeatmap(rows: LessonLogHeatmapRow[]) {
  const periods = new Set<number>();
  const counts = { logged: 0, missing: 0, excused: 0, upcoming: 0, unavailable: 0 };
  let unnumbered = false;

  rows.forEach(({ periods: assignments }) => {
    assignments.forEach((assignment) => {
      counts[assignment.status] += 1;
      if (assignment.periodNumber == null) unnumbered = true;
      else periods.add(assignment.periodNumber);
    });
  });

  const columns: (number | null)[] = [...periods].sort((left, right) => left - right);
  if (unnumbered) columns.push(null);
  return { counts, columns };
}

export function filterHeatmap(
  rows: LessonLogHeatmapRow[],
  teacherSearch: string,
  status: HeatmapStatus | 'all'
) {
  const words = teacherSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const teachers = words.length
    ? rows.filter(({ teacherName }) =>
        words.every((word) => teacherName?.toLowerCase().includes(word))
      )
    : rows;
  const assignments = status === 'all'
    ? teachers
    : teachers.flatMap((row) => {
        const periods = row.periods.filter((period) => period.status === status);
        return periods.length ? [{ ...row, periods }] : [];
      });
  return { assignments, hasMatchingTeachers: teachers.length > 0 };
}
