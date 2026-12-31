import type { LabelColor } from 'src/components/label';
import type { TimetableValidationIssue } from 'src/components/timetable/timetableValidationIssues';

import { extractTimetableApiIssues } from 'src/components/timetable/timetableValidationIssues';

export const getTimetableApiErrorMessage = (error: unknown) => {
  const [issue] = extractTimetableApiIssues(error);
  return (
    issue?.description ||
    'Server validation failed. Please review timetable conflicts and try again.'
  );
};

export const createValidationIssue = (
  title: string,
  description: string,
  details?: Record<string, string>
): TimetableValidationIssue => ({
  title,
  description,
  severity: 'error',
  details,
});

export const getDisplayStatus = (row: {
  isReady: boolean;
  status: number;
  conflictCount: number;
  teacherTotalCount: number;
  teacherAssignedCount: number;
  roomTotalCount: number;
  roomAssignedCount: number;
  filledSlots: number;
  weeklySlots: number;
}) => {
  if (!row.isReady) return 'Not Ready';
  if (row.status === 0) return 'Not Started';
  if (row.conflictCount > 0) return 'Conflict Found';
  if (row.status === 2) return 'Published';
  const teacherPending = row.teacherTotalCount - row.teacherAssignedCount;
  const roomPending = row.roomTotalCount - row.roomAssignedCount;
  if (row.filledSlots === row.weeklySlots && teacherPending === 0 && roomPending === 0) {
    return 'Ready to Publish';
  }
  if (row.filledSlots > 0) return 'In Progress';
  return 'Draft';
};

export const DISPLAY_STATUS_COLORS: Record<string, LabelColor> = {
  'Not Ready': 'error',
  'Not Started': 'default',
  'Conflict Found': 'error',
  Published: 'success',
  'Ready to Publish': 'success',
  'In Progress': 'info',
  Draft: 'warning',
};
