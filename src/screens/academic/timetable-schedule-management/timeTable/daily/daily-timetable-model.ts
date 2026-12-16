import type {
  DailyTimetablePeriod,
  DailyTimetableDivision,
} from 'src/redux/academicAPI/timetableApi/dailyTimetableContracts';

export type DailyTimetableView = 'class' | 'teacher';

export type ScheduleEntry = {
  id: string;
  period: DailyTimetablePeriod;
  divisionName: string;
  teacherRole: 'original' | 'substitute' | null;
};

export type ScheduleRow = {
  id: string;
  name: string;
  note?: string;
  entries: ScheduleEntry[];
};

const dayLabels: Partial<Record<DailyTimetableDivision['dayType'], string>> = {
  holiday: 'Closed',
  halfDay: 'Half-day',
  nonWorkingDay: 'Non-working day',
  noPublishedTimetable: 'No published timetable',
};

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatTimeRange(start: string, end: string) {
  return `${timeFormatter.format(new Date(start))}–${timeFormatter.format(new Date(end))}`;
}

export function divisionName(row: DailyTimetableDivision) {
  return `${row.standardName} · ${row.divisionName}`;
}

export function dayNote(row: DailyTimetableDivision) {
  const label = dayLabels[row.dayType];
  return [label, row.dayTitle].filter(Boolean).join(' · ') || (row.periods.length ? '' : 'No scheduled periods');
}

export function timeKey(period: DailyTimetablePeriod) {
  return `${period.start}/${period.end}`;
}

function classRows(divisions: DailyTimetableDivision[]): ScheduleRow[] {
  return divisions.map((row) => ({
    id: row.divisionId,
    name: divisionName(row),
    note: dayNote(row),
    entries: row.periods.map((period) => ({
      id: `${row.divisionId}:${period.slotSubjectId ?? period.slotId}`,
      period,
      divisionName: divisionName(row),
      teacherRole: null,
    })),
  }));
}

export function scheduleRows(
  divisions: DailyTimetableDivision[],
  view: DailyTimetableView
): ScheduleRow[] {
  const rows = classRows(divisions);
  if (view === 'class') return rows;

  const teachers = new Map<string, ScheduleRow>();
  function addTeacher(
    id: string,
    name: string | null | undefined,
    entry: ScheduleEntry,
    teacherRole: ScheduleEntry['teacherRole']
  ) {
    const row = teachers.get(id) ?? { id, name: name || 'Teacher name unavailable', entries: [] };
    row.entries.push({ ...entry, teacherRole });
    teachers.set(id, row);
  }

  rows.forEach((row) => {
    row.entries.forEach((entry) => {
      const { period } = entry;
      if (period.kind === 'period') {
        const original = period.originalTeacherId;
        const replacement =
          period.coverageStatus === 'substituted' ? period.effectiveTeacherId : null;
        if (original) addTeacher(original, period.originalTeacherName, entry, 'original');
        if (replacement && replacement !== original) {
          addTeacher(replacement, period.effectiveTeacherName, entry, 'substitute');
        }
      }
    });
  });

  return Array.from(teachers.values()).sort(
    (left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id)
  );
}
