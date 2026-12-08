import type { TeacherDashboardClass } from 'src/redux/student/dashboard/student-module-dashboard-types';

export function teacherClassLabels(classes: readonly TeacherDashboardClass[]) {
  const named = classes.map((assignment) => ({
    ...assignment,
    name: `${assignment.className} · ${assignment.divisionName}`,
  }));
  const counts = new Map<string, number>();
  named.forEach(({ name }) => counts.set(name, (counts.get(name) ?? 0) + 1));
  return new Map(
    named.map(({ divisionId, name, boardName, mediumName }) => {
      const detail =
        (counts.get(name) ?? 0) > 1 ? [boardName, mediumName].filter(Boolean).join(' / ') : '';
      return [divisionId, detail ? `${name} (${detail})` : name] as const;
    })
  );
}
