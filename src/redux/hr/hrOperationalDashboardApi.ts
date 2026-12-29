import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export type DailyStaffStatus =
  'Present' | 'Absent' | 'OnLeave' | 'HalfDay' | 'NotMarked' | 'NotScheduled' | 'NeedsSetup';
export type DashboardSectionState = 'Available' | 'Forbidden' | 'Failed' | 'Unavailable';
export type DashboardOption = { id: string; name: string };
export type DashboardCounts = {
  date: string;
  staffCount: number;
  present: number;
  absent: number;
  onLeave: number;
  halfDay: number;
  notMarked: number;
  notScheduled: number;
  needsSetup: number;
  needsReview: number;
};
export type DashboardStaff = {
  employeeId: string;
  name: string;
  employeeCode: string;
  isTeaching: boolean;
  department?: string | null;
  stages: DashboardOption[];
  shiftName?: string | null;
  status: DailyStaffStatus;
  approvedLeaveCoverage?: 'FullDay' | 'HalfDay' | null;
  source?: string | null;
  timeIn?: string | null;
  timeOut?: string | null;
  reviewFlags: {
    code:
      | 'FullDayLeaveConflict'
      | 'IncompletePunch'
      | 'CalendarNeedsConfiguration'
      | 'AttendanceOnNonWorkingDay'
      | 'RemainingHalfDayUnmarked'
      | 'ConflictingAttendanceRecords';
    message: string;
  }[];
};
export type DashboardPerson = { employeeId: string; name: string; department?: string | null };
export type AttendanceGroup = Omit<DashboardCounts, 'date' | 'needsReview'> & {
  name?: string | null;
};
export type DashboardLeave = DashboardPerson & {
  leaveId: string;
  from: string;
  to: string;
  halfDay: boolean;
};
export type LeaveTeamOverview = {
  asOfDate: string;
  generatedAt: string;
  staffCount: number;
  pendingCount: number;
  oldestPendingDays?: number | null;
  pendingStartingSoon: number;
  awayToday: number;
  pending: DashboardLeave[];
  /** Every approved leave in the window. The list itself stops at a few rows. */
  upcomingCount: number;
  upcoming: DashboardLeave[];
  days: { date: string; away: number; halfDay: number }[];
};
export type PayrollRunState = 'NotStarted' | 'Calculating' | 'Current' | 'OutOfDate' | 'Failed';
/** Each staff member belongs to one step. Issued, under review and paid all have payslips. */
export type PayrollCycle = {
  staffCount: number;
  notCalculated: number;
  toReview: number;
  reviewed: number;
  submitted: number;
  issued: number;
  underReview: number;
  paid: number;
  blockedCount: number;
  missingAttendanceCount: number;
  missingSalaryStructureCount: number;
  policyConfigurationIssueCount: number;
  blockingIssues: { code: string; count: number }[];
  runState: PayrollRunState;
  lastCalculatedAt?: string | null;
};
export type PayrollOverview = {
  month: string;
  generatedAt: string;
  capabilities: {
    canViewCycle: boolean;
    canViewWorkingAmounts: boolean;
    canViewIssuedAmounts: boolean;
  };
  cycle?: PayrollCycle | null;
  amounts?: {
    workingNetPay?: number | null;
    issuedNetPay: number;
    underReviewNetPay: number;
    paidNetPay: number;
  } | null;
  trend?: { month: string; staffCount: number; netPay: number }[] | null;
};
export type AttendanceDashboard = {
  asOfDate: string;
  generatedAt: string;
  scopeLabel: string;
  summary: DashboardCounts;
  trend: DashboardCounts[];
  unavailableDates: string[];
  review?: (Pick<DashboardStaff, 'employeeId' | 'name' | 'status'> & {
    flags: DashboardStaff['reviewFlags'];
  })[];
  groups?: AttendanceGroup[];
  absent?: DashboardPerson[];
  notMarked?: DashboardPerson[];
};
export type DashboardCapabilities = {
  canViewAttendance: boolean;
  canViewStaff: boolean;
  canViewEmployees: boolean;
  canMarkAttendance: boolean;
  canViewLeave: boolean;
  canViewPayroll: boolean;
  canOpenPayroll: boolean;
  canViewOnboarding: boolean;
  canOpenOnboarding: boolean;
  canViewAppraisals: boolean;
  canAddEmployees: boolean;
};
export type OperationalOverview = {
  date: string;
  asOfDate: string;
  generatedAt: string;
  scopeLabel: string;
  hrSetupReady?: boolean | null;
  capabilities: DashboardCapabilities;
  attendanceState: DashboardSectionState;
  workforceState: DashboardSectionState;
  leaveState: DashboardSectionState;
  payrollState: DashboardSectionState;
  onboardingState: DashboardSectionState;
  appraisalState: DashboardSectionState;
  onboardingUnavailableReason?: string | null;
  workforce?: {
    activeStaff: number;
    teaching: number;
    nonTeaching: number;
    joinedThisMonth: number;
  } | null;
  leave?: {
    pendingRequests: number;
    oldestPendingDays?: number | null;
    pendingStartingSoon: number;
    awayToday: number;
    upcomingCount: number;
    upcoming: DashboardLeave[];
  } | null;
  onboarding?: { readyCount: number; inProgressCount: number } | null;
  appraisal?: { pendingCount: number; overdueCount: number; nextDeadline?: string | null } | null;
  summary?: DashboardCounts | null;
  trend?: DashboardCounts[] | null;
  payroll?: (PayrollCycle & { month: string }) | null;
};
export type OverviewQuery = {
  setupAcademicYearId?: string;
  // Cache identity only. Never sent to the server or trusted for authorization.
  accessKey: string;
};
export type StaffQuery = OverviewQuery & {
  date: string;
  isTeaching?: boolean;
  educationMediumStageId?: string;
  department?: string;
  shiftId?: string;
  search?: string;
  status?: DailyStaffStatus | 'Review';
  sorting: string;
  skipCount: number;
  maxResultCount: number;
};
export type OperationalStaffPage = {
  date: string;
  generatedAt: string;
  totalCount: number;
  items: DashboardStaff[];
};

/** Shows the last result at once on return. Every mount still refetches, and accessKey isolates users. */
const RETURN_VISIT_SECONDS = 300;

export const operationalDashboardApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getHRAttendanceDashboard: builder.query<
      AttendanceDashboard,
      { date?: string; accessKey: string }
    >({
      query: ({ date }) => ({
        url: '/hr/dashboard/attendance',
        params: date ? { date } : undefined,
        cache: 'no-store',
      }),
      providesTags: [
        employeeType.hrDashboard,
        employeeType.employee,
        employeeType.attendance,
        employeeType.employeeLeavePolicy,
      ],
      keepUnusedDataFor: RETURN_VISIT_SECONDS,
    }),
    getHROperationalOverview: builder.query<OperationalOverview, OverviewQuery>({
      query: ({ accessKey, ...params }) => ({
        url: '/hr/dashboard/overview',
        params,
        cache: 'no-store',
      }),
      providesTags: [
        employeeType.hrDashboard,
        employeeType.employee,
        employeeType.attendance,
        employeeType.runPayroll,
        employeeType.employeeLeavePolicy,
        employeeType.employeeApplication,
        employeeType.professionalReview,
      ],
      keepUnusedDataFor: RETURN_VISIT_SECONDS,
    }),
    getHRPayrollOverview: builder.query<
      PayrollOverview,
      { month: string; academicYearId?: string; accessKey: string }
    >({
      query: ({ accessKey, ...params }) => ({
        url: '/payroll/run/overview',
        params,
        cache: 'no-store',
      }),
      providesTags: (_result, _error, { month, academicYearId }) => [
        employeeType.employee,
        { type: employeeType.runPayroll, id: `${academicYearId}/${month}` },
        employeeType.salarySlip,
        employeeType.hrDashboard,
        employeeType.attendanceRule,
      ],
      keepUnusedDataFor: RETURN_VISIT_SECONDS,
    }),
    getHRLeaveTeamOverview: builder.query<LeaveTeamOverview, { accessKey: string }>({
      query: () => ({ url: '/leave-management/team-overview', cache: 'no-store' }),
      providesTags: [
        employeeType.hrDashboard,
        employeeType.employee,
        employeeType.employeeLeavePolicy,
      ],
      keepUnusedDataFor: RETURN_VISIT_SECONDS,
    }),
    getHROperationalStaff: builder.query<OperationalStaffPage, StaffQuery>({
      query: ({ accessKey, ...params }) => ({ url: '/hr/dashboard/staff', params }),
      providesTags: [employeeType.hrDashboard, employeeType.employee, employeeType.attendance],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useGetHRPayrollOverviewQuery,
  useGetHRLeaveTeamOverviewQuery,
  useGetHRAttendanceDashboardQuery,
  useGetHROperationalOverviewQuery,
  useGetHROperationalStaffQuery,
} = operationalDashboardApi;
