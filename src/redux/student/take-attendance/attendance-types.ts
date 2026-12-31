import type { AttendanceStatus } from 'src/enums/student-attendace-status';
import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';

export interface AttendanceContext {
  isAdmin: boolean;
  schoolToday: string;
  canManageLock: boolean;
  options: StudentDirectoryOptions;
  assignedClasses: { standardId: string; divisionId: string }[];
}
export interface AttendanceWorkspaceFilter {
  academicYearId: string;
  date: string;
  boardId?: string;
  mediumId?: string;
  standardId?: string;
  divisionId?: string;
  search?: string;
  sorting?: string;
  skipCount: number;
  maxResultCount: number;
}
export interface AttendanceWorkspace {
  items: AttendanceStudent[];
  totalCount: number;
}

export interface AttendanceFilter {
  AcademicYearId: string;
  StandardId: string;
  DivisionId: string;
  Date: string;
  IncludeCumulativeSummary?: boolean;
}
export interface AttendancePolicySummary {
  sameDayCorrectionRequiresReason?: boolean;
  allowLate: boolean;
  allowHalfDay: boolean;
  halfDayCredit: number;
  lateCredit: number;
}
export interface AttendanceStudent {
  studentId: string;
  enrollmentId?: string | null;
  grNo?: number | string | null;
  grNumber?: string | null;
  rollNo?: number | string | null;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  organizationName?: string;
  standardName?: string;
  divisionName?: string;
  status: AttendanceStatus;
  remarks?: string | null;
  guardianAbsenceReason?: string | null;
  late: boolean;
  halfDay: boolean;
  isExpected: boolean;
  requiresCorrectionApproval?: boolean;
  needsCreditCorrection?: boolean;
  notExpectedReason?: string | null;
  approvedLeaveId?: string | null;
  scheduleLabel?: string | null;
}
export interface AttendanceDay {
  attendanceDayId?: string | null;
  date: string;
  isLocked: boolean;
  isSubmitted: boolean;
  isPastMarkingCutoff?: boolean;
  needsReview?: boolean;
  revision?: string | null;
  rosterRevision: string;
  canMark: boolean;
  canSubmit?: boolean;
  canLock?: boolean;
  isExpected: boolean;
  notExpectedReason?: string | null;
  policy: AttendancePolicySummary;
  students: AttendanceStudent[];
}
export interface AttendanceScope {
  academicYearId: string;
  standardId: string;
  divisionId: string;
  date: string;
}
export interface AttendanceMark extends AttendanceScope {
  revision?: string | null;
  rosterRevision: string;
  submit: boolean;
  operationId: string;
  correctionReason?: string;
  entries: {
    studentId: string;
    enrollmentId?: string | null;
    status: AttendanceStatus;
    late: boolean;
    halfDay: boolean;
    remarks: string;
  }[];
}
export interface AttendanceMarkResult {
  attendanceDayId?: string;
  revision?: string | null;
  isSubmitted: boolean;
}

export interface AttendanceCorrectionRequest extends AttendanceScope {
  studentId: string;
  status: AttendanceStatus;
  late: boolean;
  halfDay: boolean;
  remarks: string;
  reason: string;
  revision: string;
  operationId: string;
}
