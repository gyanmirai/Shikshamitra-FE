export type EmployeeDashboardStatus =
  | 'Present'
  | 'HalfDay'
  | 'Absent'
  | 'HalfDayLeave'
  | 'FullDayLeave'
  | 'Holiday'
  | 'WeeklyOff'
  | 'NotMarked'
  | 'NotAvailable';

export interface EmployeeDashboardAttendanceDay {
  date: string;
  status: EmployeeDashboardStatus;
  timeIn?: string | null;
  timeOut?: string | null;
  remarks?: string | null;
}

export interface EmployeeDashboardAttendanceMonth {
  month: string;
  present: number;
  halfDay: number;
  absent: number;
  halfDayLeave: number;
  fullDayLeave: number;
}

export interface EmployeeDashboardHoliday {
  name: string;
  fromDate: string;
  toDate: string;
}

export interface EmployeeDashboardData {
  employeeId: string;
  date: string;
  academicYearId?: string | null;
  academicYearName?: string | null;
  dataNotice?: string | null;
  todayStatus: EmployeeDashboardStatus;
  attendancePercentage?: number | null;
  recordedAttendanceDays: number;
  leaveBalanceDays?: number | null;
  hasUnlimitedLeave: boolean;
  isLeaveBalanceAvailable: boolean;
  pendingLeaveRequests: number;
  upcomingHoliday?: EmployeeDashboardHoliday | null;
  attendanceDays: EmployeeDashboardAttendanceDay[];
  attendanceTrend: EmployeeDashboardAttendanceMonth[];
  holidays: EmployeeDashboardHoliday[];
}
