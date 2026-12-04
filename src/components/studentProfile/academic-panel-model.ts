import type { TimetableSlot } from 'src/screens/academic/timetable-schedule-management/timeTable/type';
import type {
  StudentAcademicContext,
  AcademicResponseContext,
  AcademicTimetablePeriod,
} from 'src/redux/student/records/student-profile-academic-api';

import { fTime } from 'src/utils/format-time';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { isPermissionDeniedMessage } from 'src/utils/permission-denied';

export const taskStatuses = [
  { value: 'pending', label: 'Pending' },
  { value: 'late', label: 'Late' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'submittedEditable', label: 'Submitted (student can edit)' },
  { value: 'checked', label: 'Checked' },
  { value: 'completed', label: 'Completed' },
];

export const examStatuses = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

export function isAcademicAccessDenied(error: unknown): boolean {
  if (error && typeof error === 'object' && 'status' in error) {
    if (error.status === 401 || error.status === 403) return true;
  }
  const { detail, errorCode } = parseApiProblemDetail(error);
  return errorCode === 'UserScope:AccessDenied' || isPermissionDeniedMessage(detail);
}

export function matchesAcademicContext(
  response: AcademicResponseContext | undefined,
  context: StudentAcademicContext
): response is AcademicResponseContext {
  return (
    response?.studentId?.toLowerCase() === context.studentId.toLowerCase() &&
    response?.academicYearId?.toLowerCase() === context.academicYearId.toLowerCase()
  );
}

function schoolClockParts(value?: string | null) {
  // The exam API stores school clock values as DateTime, independent of browser time zone.
  const time = value?.match(/(?:^|T)([01]\d|2[0-3]):([0-5]\d)/);
  return time ? [Number(time[1]), Number(time[2])] : null;
}

export function formatAcademicClock(value?: string | null) {
  const time = schoolClockParts(value);
  return (time && fTime(new Date(2000, 0, 1, time[0], time[1]))) || '—';
}

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function studentTimetableSlots(
  periods: AcademicTimetablePeriod[],
  defaultColor: string
): TimetableSlot[] {
  const rows = new Map<string, Map<string, AcademicTimetablePeriod>>();
  const days = new Set<string>();
  periods.forEach((period) => {
    const start = schoolClockParts(period.startTime);
    const end = schoolClockParts(period.endTime);
    if (!weekdays.includes(period.day) || !start || !end) return;

    const key = `${period.startTime}-${period.endTime}`;
    const row = rows.get(key) ?? new Map();
    row.set(period.day, period);
    rows.set(key, row);
    days.add(period.day);
  });

  const visibleDays = weekdays.filter((day) => days.has(day));
  return Array.from(rows)
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([, periodsByDay]) => {
      const { startTime, endTime } = periodsByDay.values().next().value!;
      return {
        startTime: formatAcademicClock(startTime),
        endTime: formatAcademicClock(endTime),
        // A break for one day must not replace a subject at the same time on another day.
        isBreak: false,
        dayData: visibleDays.map((day) => {
          const period = periodsByDay.get(day);
          return {
            day: day.slice(0, 3),
            subjectColor: period?.subjectColor || defaultColor,
            slotType: period?.isBreak ? 'break' : period ? 'period' : 'zed',
            subjects:
              period?.subjectName && !period.isBreak
                ? [
                    {
                      subject: period.subjectName,
                      teacher: period.teacherName,
                      room: period.roomName,
                    },
                  ]
                : [],
          };
        }),
      };
    });
}
