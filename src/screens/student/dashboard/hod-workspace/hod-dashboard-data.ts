import type {
  HodDashboardPath,
  HodStudentDashboard,
  HodStudentDashboardInput,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { registerNeedsSubmission } from '../teacher-workspace/teacher-dashboard-attendance';

export type HodScope = Pick<HodStudentDashboardInput, 'subjectId' | 'standardId' | 'divisionId'>;
export type ProgressFilter = 'all' | 'syllabus' | 'evaluations';

export const hodTeacherNames = (row: HodStudentDashboard['rows'][number]) =>
  row.teachers?.map(({ name }) => name).join(', ') || '—';

export const hodClassName = ({ standardName, divisionName }: HodDashboardPath) =>
  `${standardName} · ${divisionName}`;

export const hodClassKey = ({
  standardId,
  divisionId,
}: Pick<HodDashboardPath, 'standardId' | 'divisionId'>) => `${standardId}:${divisionId}`;

export const hodRowKey = (row: HodDashboardPath) => `${hodClassKey(row)}:${row.subjectId}`;

export function hodClasses(paths: HodDashboardPath[]) {
  const classes = new Map<
    string,
    { id: string; label: string; context: string; subjects: string[] }
  >();
  paths.forEach((path) => {
    const id = hodClassKey(path);
    const entry = classes.get(id) ?? {
      id,
      label: hodClassName(path),
      context: [path.boardName, path.mediumName].filter(Boolean).join(' · '),
      subjects: [],
    };
    if (!entry.subjects.includes(path.subjectName)) entry.subjects.push(path.subjectName);
    classes.set(id, entry);
  });
  const labelCounts = new Map<string, number>();
  classes.forEach(({ label }) => labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1));
  return [...classes.values()].map(({ id, label, context, subjects }) => ({
    id,
    label: (labelCounts.get(label) ?? 0) > 1 && context ? `${label} · ${context}` : label,
    subjects,
  }));
}

type SelectOption = { value: string; label: string; context?: string };

function scopeOptions(options: SelectOption[]) {
  const unique = Array.from(new Map(options.map((option) => [option.value, option])).values());
  const labelCounts = new Map<string, number>();
  unique.forEach(({ label }) => labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1));
  return unique
    .map(({ value, label, context }) => ({
      value,
      label: (labelCounts.get(label) ?? 0) > 1 && context ? `${label} · ${context}` : label,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export function hodFilterOptions(paths: HodDashboardPath[], scope: HodScope) {
  const pathContext = (path: HodDashboardPath) =>
    [path.boardName, path.mediumName].filter(Boolean).join(' · ');
  const subjectPaths = paths.filter(
    (path) => !scope.subjectId || scope.subjectId === path.subjectId
  );
  const standardPaths = subjectPaths.filter(
    (path) => !scope.standardId || scope.standardId === path.standardId
  );
  return {
    subjects: scopeOptions(
      paths.map((path) => ({
        value: path.subjectId,
        label: path.subjectName,
        context: pathContext(path),
      }))
    ),
    standards: scopeOptions(
      subjectPaths.map((path) => ({
        value: path.standardId,
        label: path.standardName,
        context: pathContext(path),
      }))
    ),
    divisions: scopeOptions(
      standardPaths.map((path) => ({
        value: path.divisionId,
        label: scope.standardId ? path.divisionName : hodClassName(path),
        context: pathContext(path),
      }))
    ),
  };
}

export function validHodScope(
  scope: HodScope,
  options: ReturnType<typeof hodFilterOptions>
): HodScope {
  const { subjectId, standardId, divisionId } = scope;
  if (subjectId && !options.subjects.some(({ value }) => value === subjectId)) return {};
  if (standardId && !options.standards.some(({ value }) => value === standardId))
    return { subjectId };
  if (divisionId && !options.divisions.some(({ value }) => value === divisionId))
    return { subjectId, standardId };
  return scope;
}

export function hodDashboardCounts(data: HodStudentDashboard) {
  const { rows, registers } = data;
  const registerAvailable = data.canViewAttendance && data.attendanceAvailability === 'available';
  return {
    teachers: data.reportingTeachers?.length ?? null,
    classes: hodClasses(rows).length,
    registers: registerAvailable ? registers.filter(registerNeedsSubmission).length : null,
    evaluations: data.canViewEvaluations
      ? rows.reduce((total, row) => total + (row.pendingEvaluations ?? 0), 0)
      : null,
    syllabus: data.canViewProgress
      ? rows.reduce((total, row) => total + (row.behindChapters ?? 0), 0)
      : null,
    completedChapters:
      data.canViewProgress && rows.every((row) => row.completedChapters != null)
        ? rows.reduce((total, row) => total + (row.completedChapters ?? 0), 0)
        : null,
    totalChapters:
      data.canViewProgress && rows.every((row) => row.totalChapters != null)
        ? rows.reduce((total, row) => total + (row.totalChapters ?? 0), 0)
        : null,
  };
}
