import type { Dayjs } from 'dayjs';
import type {
  ApiLookupOption,
  ApiAffectedLecture,
  ApiSubstitutionRow,
  ApiSuggestedTeacher,
  ApiTeacherAvailabilityRow,
} from 'src/redux/academicAPI/timetableApi/substitutionManagementApi';

import dayjs from 'dayjs';
import { dateFormat, dateConvertor } from 'src/utils/dateConvertor';

import { todayIso } from './substitutionData';

import type {
  ConflictStatus,
  SubstitutionRow,
  AffectedLectureRow,
  SubstitutionStatus,
  AvailableTeacherRow,
  SubstitutionPriority,
  AcknowledgementStatus,
} from './substitutionData';

export const priorityValueMap: Record<SubstitutionPriority, number> = {
  Low: 0,
  Normal: 1,
  High: 2,
  Urgent: 3,
};

export const sourceValueMap: Record<SubstitutionRow['source'], number> = {
  Manual: 0,
  'AI Suggested': 1,
  'Auto Created': 2,
  'HR Leave': 3,
  Calendar: 4,
  Attendance: 5,
};

export const availabilityStatusValueMap: Record<string, number> = {
  Unavailable: 0,
  Leave: 1,
  Training: 2,
  Meeting: 3,
  'Exam Duty': 4,
  'Other Duty': 5,
};

export const sourceTypeValueMap: Record<string, number> = {
  Manual: 0,
  'HR Leave': 1,
  Attendance: 2,
  Calendar: 3,
  'Exam Duty': 4,
  Event: 5,
};

const statusLabelMap: Record<number, SubstitutionStatus> = {
  0: 'Pending',
  1: 'Assigned',
  2: 'Waiting Ack',
  3: 'Acknowledged',
  4: 'Completed',
  5: 'Rejected',
  6: 'Cancelled',
  7: 'Conflict',
  8: 'Expired',
};

const acknowledgementLabelMap: Record<number, AcknowledgementStatus> = {
  0: 'Not Sent',
  1: 'Sent',
  2: 'Seen',
  3: 'Accepted',
  4: 'Rejected',
  5: 'Change Requested',
  6: 'Escalated',
};

const conflictLabelMap: Record<number, ConflictStatus> = {
  0: 'Clear',
  1: 'Info',
  2: 'Warning',
  3: 'Hard Block',
};

const sourceLabelMap: Record<number, SubstitutionRow['source']> = {
  0: 'Manual',
  1: 'AI Suggested',
  2: 'Auto Created',
  3: 'HR Leave',
  4: 'Calendar',
  5: 'Attendance',
  6: 'Auto Created',
};

const availabilityStatusLabelMap: Record<number, string> = {
  0: 'Unavailable',
  1: 'Leave',
  2: 'Training',
  3: 'Meeting',
  4: 'Exam Duty',
  5: 'Other Duty',
};

export const getAvailabilityStatusColor = (
  status?: string
): 'error' | 'warning' | 'info' | 'secondary' | 'primary' | 'success' | 'default' => {
  const norm = (status || '').toLowerCase();
  if (norm.includes('unavail')) return 'error';
  if (norm.includes('leave')) return 'warning';
  if (norm.includes('train')) return 'info';
  if (norm.includes('meet')) return 'secondary';
  if (norm.includes('exam')) return 'primary';
  if (norm.includes('avail')) return 'success';
  return 'default';
};

const sourceTypeLabelMap: Record<number, string> = {
  0: 'Manual',
  1: 'HR Leave',
  2: 'Attendance',
  3: 'Calendar',
  4: 'Exam Duty',
  5: 'Event',
};

export const viewDateFormat = 'DD-MM-YYYY';

export const formatViewDate = (value?: string | null) =>
  value && dayjs(value).isValid() ? dayjs(value).format(viewDateFormat) : '-';

export const toDateTimeOffset = (value?: Dayjs | null) =>
  value?.isValid() ? dateConvertor(value.format(dateFormat)) : '';

export type SelectOption = {
  value: string;
  label: string;
};

const normalizeEnumText = (value: string | number | undefined | null): string =>
  typeof value === 'number' ? '' : (value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');

const toSubstitutionStatus = (value: string | number): SubstitutionStatus => {
  if (typeof value === 'number') return statusLabelMap[value] ?? 'Pending';
  const normalized = normalizeEnumText(value);
  return statusColor[normalized as SubstitutionStatus]
    ? (normalized as SubstitutionStatus)
    : 'Pending';
};

const toAcknowledgementStatus = (value: string | number): AcknowledgementStatus => {
  if (typeof value === 'number') return acknowledgementLabelMap[value] ?? 'Not Sent';
  const normalized = normalizeEnumText(value);
  return acknowledgementColor[normalized as AcknowledgementStatus]
    ? (normalized as AcknowledgementStatus)
    : 'Not Sent';
};

const toConflictStatus = (value: string | number): ConflictStatus => {
  if (typeof value === 'number') return conflictLabelMap[value] ?? 'Clear';
  const normalized = normalizeEnumText(value);
  return conflictColor[normalized as ConflictStatus] ? (normalized as ConflictStatus) : 'Clear';
};

const toSubstitutionSource = (value: string | number): SubstitutionRow['source'] => {
  if (typeof value === 'number') return sourceLabelMap[value] ?? 'Manual';
  const normalized = normalizeEnumText(value);
  const allowed: SubstitutionRow['source'][] = [
    'Manual',
    'AI Suggested',
    'Auto Created',
    'HR Leave',
    'Calendar',
    'Attendance',
  ];
  return allowed.includes(normalized as SubstitutionRow['source'])
    ? (normalized as SubstitutionRow['source'])
    : 'Manual';
};

export const toAssignmentSourceFromAvailability = (value: string): SubstitutionRow['source'] => {
  const normalized = normalizeEnumText(value);
  if (normalized === 'HR Leave') return 'HR Leave';
  if (normalized === 'Attendance') return 'Attendance';
  if (normalized === 'Calendar' || normalized === 'Academic Calendar') return 'Calendar';
  return 'Manual';
};

const toPriority = (value: string | number): SubstitutionPriority => {
  if (typeof value === 'number') {
    return (Object.entries(priorityValueMap).find(([, enumValue]) => enumValue === value)?.[0] ??
      'Normal') as SubstitutionPriority;
  }

  return value in priorityValueMap ? (value as SubstitutionPriority) : 'Normal';
};

export const mapApiSubstitution = (item: ApiSubstitutionRow): SubstitutionRow => ({
  id: item.id,
  date: dayjs(item.date).format('YYYY-MM-DD'),
  day: item.day,
  period: item.period,
  startTime: item.startTime,
  endTime: item.endTime,
  time: item.time,
  className: item.className,
  divisionName: item.divisionName,
  departmentName: item.departmentName,
  subjectName: item.subjectName,
  originalTeacherName: item.originalTeacherName,
  substituteTeacherName: item.substituteTeacherName || undefined,
  roomName: item.roomName,
  assignedRoomName: item.assignedRoomName || undefined,
  reason: item.reason,
  status: toSubstitutionStatus(item.status),
  priority: toPriority(item.priority),
  acknowledgementStatus: toAcknowledgementStatus(item.acknowledgementStatus),
  notificationStatus: item.notificationStatus as SubstitutionRow['notificationStatus'],
  source: toSubstitutionSource(item.source),
  conflictStatus: toConflictStatus(item.conflictStatus),
  conflictReason: item.conflictReason || undefined,
  aiScore: item.aiScore || undefined,
  isAiSuggested: item.isAiSuggested,
  workloadStatus: item.workloadStatus as SubstitutionRow['workloadStatus'],
  acknowledgementRequired: item.acknowledgementRequired,
  isResponseWindowOpen: item.isResponseWindowOpen ?? true,
  createdAt: item.createdAt,
  acknowledgedAt: item.acknowledgedAt || undefined,
  completedAt: item.completedAt || undefined,
  remarks: item.remarks || undefined,
  auditLog: item.auditLog.map((entry) => ({
    at: entry.at,
    actor: entry.actor,
    action: entry.action,
  })),
});

export const mapApiTeacherAvailability = (item: ApiTeacherAvailabilityRow) => ({
  id: item.id,
  teacherId: item.teacherId,
  teacherName: item.teacherName,
  departmentName: item.departmentName,
  availabilityDate: dayjs(item.availabilityDate).format('YYYY-MM-DD'),
  startTime: item.startTime,
  endTime: item.endTime,
  availabilityStatus:
    typeof item.availabilityStatus === 'number'
      ? (availabilityStatusLabelMap[item.availabilityStatus] ?? 'Unavailable')
      : normalizeEnumText(item.availabilityStatus),
  sourceType:
    typeof item.sourceType === 'number'
      ? (sourceTypeLabelMap[item.sourceType] ?? 'Manual')
      : normalizeEnumText(item.sourceType),
  reason: item.reason,
  isFullDay: item.isFullDay,
  affectedLectureCount: item.affectedLectureCount,
  coveredLectureCount: item.coveredLectureCount,
  uncoveredLectureCount: item.uncoveredLectureCount,
  canCreateSubstitution: item.canCreateSubstitution === true,
  notifyLeadership: item.notifyLeadership,
  activeSubstitutionStatuses: (item.activeSubstitutionStatuses ?? [])
    .map(toSubstitutionStatus)
    .filter((status, index, statuses) => statuses.indexOf(status) === index),
  activeSubstitutionIds: item.activeSubstitutionIds ?? [],
  pendingSubstitutionIds: item.pendingSubstitutionIds ?? [],
  attachmentName: item.attachmentName || undefined,
  remarks: item.remarks || undefined,
});

export const mapApiSuggestedTeacher = (item: ApiSuggestedTeacher): AvailableTeacherRow => ({
  teacherId: item.teacherId || item.teacherName,
  teacherName: item.teacherName,
  departmentName: item.departmentName,
  canTeachSubject: item.canTeachSubject,
  hasConflict: item.hasConflict,
  conflictSeverity: toConflictStatus(item.conflictSeverity),
  conflictReason: item.conflictReason || undefined,
  todaySubstitutionCount: item.todaySubstitutionCount,
  weekSubstitutionCount: item.weekSubstitutionCount,
  monthSubstitutionCount: item.monthSubstitutionCount,
  todayTeachingLoad: item.todayTeachingLoad,
  freePeriods: item.freePeriods,
  lastDutyDate: item.lastDutyDate || '-',
  loadStatus: item.loadStatus as AvailableTeacherRow['loadStatus'],
  score: item.score,
  coverageStartTime: item.coverageStartTime || undefined,
  coverageEndTime: item.coverageEndTime || undefined,
  coverageMinutes: item.coverageMinutes,
  isFullSlotCoverage: item.isFullSlotCoverage,
  isPartialCoverage: item.isPartialCoverage,
  recommendationReason: item.recommendationReason,
});

export const mapApiAffectedLecture = (item: ApiAffectedLecture): AffectedLectureRow => ({
  id: item.slotSubjectId || `${item.period}-${item.className}-${item.divisionName}`,
  timetableId: item.timetableId,
  timetableSlotId: item.timetableSlotId,
  slotSubjectId: item.slotSubjectId,
  standardId: item.standardId,
  divisionId: item.divisionId,
  subjectId: item.subjectId,
  roomId: item.roomId,
  teacherId: item.teacherId,
  existingSubstitutionId: item.existingSubstitutionId,
  existingSubstitutionStatus: item.existingSubstitutionStatus,
  canCreateSubstitution: item.canCreateSubstitution,
  createSubstitutionBlockReason: item.createSubstitutionBlockReason,
  period: item.period,
  time: item.time,
  startTime: item.startTime,
  endTime: item.endTime,
  className: item.className,
  divisionName: item.divisionName,
  subjectName: item.subjectName,
  roomName: item.roomName,
  teacherName: item.teacherName,
});

export const getTeacherCoverageLabel = (teacher: AvailableTeacherRow) =>
  teacher.coverageStartTime && teacher.coverageEndTime
    ? `${teacher.coverageStartTime}-${teacher.coverageEndTime}`
    : 'Selected slot';

type SubstitutionFormState = {
  standardId: string;
  divisionId: string;
  timetableId: string;
  timetableSlotId: string;
  timetableSlotSubjectId: string;
  subjectId: string;
  originalTeacherId: string;
  originalRoomId: string;
  substituteTeacherId: string;
  assignedRoomId: string;
  startTime: string;
  endTime: string;
  date: Dayjs | null;
  className: string;
  divisionName: string;
  period: string;
  subjectName: string;
  originalTeacherName: string;
  substituteTeacherName: string;
  roomName: string;
  assignedRoomName: string;
  reason: string;
  priority: SubstitutionPriority;
  remarks: string;
  acknowledgementRequired: boolean;
  sendNotification: boolean;
  notificationMethod: string;
  autoReminderRule: string;
  assignmentSource: SubstitutionRow['source'];
  selectedSubstitutes: SubstituteCoverageSelection[];
};

type SubstituteCoverageSelection = {
  teacherId: string;
  teacherName: string;
  startTime: string;
  endTime: string;
  score: number;
  isPartialCoverage: boolean;
};

export type EmployeeOption = {
  id: string;
  label: string;
  departmentName?: string;
  shiftName?: string;
  shiftStartTime?: string;
  shiftEndTime?: string;
};

export type EmployeeShiftSearchRow = {
  id: string;
  fullName?: string;
  employeeName?: string;
  department?: string;
  departmentName?: string;
  shift?: {
    name?: string | null;
    startTime?: string | null;
    endTime?: string | null;
  } | null;
};

type AvailabilityFormState = {
  teacherId: string;
  teacherName: string;
  departmentName: string;
  shiftStartTime: string;
  shiftEndTime: string;
  availabilityDate: Dayjs | null;
  startTime: string;
  endTime: string;
  availabilityStatus: string;
  sourceType: string;
  reason: string;
  remarks: string;
  isFullDay: boolean;
  notifyLeadership: boolean;
  attachmentName: string;
};

export const defaultSubstitutionForm: SubstitutionFormState = {
  standardId: '',
  divisionId: '',
  timetableId: '',
  timetableSlotId: '',
  timetableSlotSubjectId: '',
  subjectId: '',
  originalTeacherId: '',
  originalRoomId: '',
  substituteTeacherId: '',
  assignedRoomId: '',
  startTime: '',
  endTime: '',
  date: dayjs(todayIso),
  className: '',
  divisionName: '',
  period: '',
  subjectName: '',
  originalTeacherName: '',
  substituteTeacherName: '',
  roomName: '',
  assignedRoomName: '',
  reason: 'Teacher Absent',
  priority: 'Normal',
  remarks: '',
  acknowledgementRequired: true,
  sendNotification: true,
  notificationMethod: 'In-app, Email, SMS',
  autoReminderRule: '10 / 20 / 30 minutes',
  assignmentSource: 'Manual',
  selectedSubstitutes: [],
};

export const defaultAvailabilityForm: AvailabilityFormState = {
  teacherId: '',
  teacherName: '',
  departmentName: '',
  shiftStartTime: '',
  shiftEndTime: '',
  availabilityDate: dayjs(todayIso),
  startTime: '09:00',
  endTime: '10:45',
  availabilityStatus: 'Unavailable',
  sourceType: 'Manual',
  reason: '',
  remarks: '',
  isFullDay: false,
  notifyLeadership: true,
  attachmentName: '',
};

export const statusColor: Record<
  SubstitutionStatus,
  'default' | 'primary' | 'success' | 'error' | 'warning' | 'info'
> = {
  Pending: 'warning',
  Assigned: 'info',
  'Waiting Ack': 'warning',
  Acknowledged: 'primary',
  Completed: 'success',
  Rejected: 'error',
  Cancelled: 'default',
  Conflict: 'error',
  Expired: 'default',
};

export const acknowledgementColor: Record<
  AcknowledgementStatus,
  'default' | 'primary' | 'success' | 'error' | 'warning' | 'info'
> = {
  'Not Sent': 'default',
  Sent: 'info',
  Seen: 'primary',
  Accepted: 'success',
  Rejected: 'error',
  'Change Requested': 'warning',
  Escalated: 'error',
};

export const conflictColor: Record<
  ConflictStatus,
  'default' | 'success' | 'error' | 'warning' | 'info'
> = {
  Clear: 'success',
  'Hard Block': 'error',
  Warning: 'warning',
  Info: 'info',
};

export const priorityColor: Record<
  SubstitutionPriority,
  'default' | 'primary' | 'error' | 'warning'
> = {
  Low: 'default',
  Normal: 'primary',
  High: 'warning',
  Urgent: 'error',
};

export const toMinutes = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

export const isOverlap = (startA: string, endA: string, startB: string, endB: string) =>
  toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);

export const buildAudit = (action: string, actor = 'System') => ({
  at: dayjs().format('HH:mm'),
  actor,
  action,
});

export const uniqueLookupOptions = <T extends ApiLookupOption>(items: T[]): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
};
