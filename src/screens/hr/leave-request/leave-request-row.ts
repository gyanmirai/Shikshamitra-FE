import type { EmployeeLeaveStatusType } from 'src/enums/employee-leave-status';

// The history and calendar endpoints use different staff and leave type labels.
export type LeaveRequestItem = {
  id: string;
  employeeId: string;
  name?: string;
  employeeName?: string;
  employeeCode?: string;
  employeeIdentifier?: string;
  mediumStageName?: string;
  mediumStageId?: string;
  paidType?: string;
  leaveType?: string;
  leaveTypeName?: string;
  appliedDate?: string;
  startDate: string;
  endDate: string;
  submittedByEmployeeCode?: string | null;
  submittedByName?: string;
  description?: string;
  remarks?: string | null;
  reason?: string;
  shiftHalf?: string | null;
  approvedSchoolTimeZoneId?: string | null;
  totalDays?: number;
  halfDay?: boolean;
  creditPending?: boolean;
  status: number | string;
};

export type LeaveSelection = {
  id: string;
  name?: string;
  employeeId?: string;
  employee?: { firstName?: string; lastName?: string; educationMediumStage?: { name?: string } };
  paidType?: string;
  mediumStageId?: string;
  organization?: string;
  academicYearName?: string;
  academicYear?: { name?: string };
  viewStartDate?: string;
  viewEndDate?: string;
  status?: number | string;
  shiftHalf?: string | null;
  approvedSchoolTimeZoneId?: string | null;
  creditPending?: boolean;
  type?: EmployeeLeaveStatusType;
};

export type LeaveActionMenu = { popover: { onClose: () => void } };
