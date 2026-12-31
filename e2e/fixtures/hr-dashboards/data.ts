import type {
  PayrollCycle,
  DashboardLeave,
  PayrollOverview,
  DashboardCounts,
  LeaveTeamOverview,
  AttendanceDashboard,
  OperationalOverview,
} from '../../../src/redux/hr/hrOperationalDashboardApi';

/** Synthetic people and figures only. The school date is fixed so layouts are repeatable. */
export const TODAY = '2026-12-25';
const generatedAt = '2026-12-25T05:30:00Z';

const addDays = (days: number) => {
  const date = new Date(`${TODAY}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const counts = (
  date: string,
  [present, halfDay, onLeave, notMarked, absent, notScheduled, needsSetup, needsReview]: number[]
): DashboardCounts => ({
  date,
  present,
  halfDay,
  onLeave,
  notMarked,
  absent,
  notScheduled,
  needsSetup,
  needsReview,
  staffCount: present + halfDay + onLeave + notMarked + absent + notScheduled + needsSetup,
});
const today = counts(TODAY, [118, 6, 9, 14, 5, 8, 2, 4]);
const trend = [
  counts(addDays(-6), [131, 4, 7, 0, 10, 8, 2, 1]),
  counts(addDays(-5), [0, 0, 0, 0, 0, 160, 2, 0]),
  counts(addDays(-4), [138, 3, 6, 0, 5, 8, 2, 0]),
  counts(addDays(-3), [134, 5, 8, 0, 5, 8, 2, 2]),
  counts(addDays(-2), [140, 2, 6, 0, 4, 8, 2, 0]),
  counts(addDays(-1), [127, 6, 11, 0, 8, 8, 2, 3]),
  today,
];
const nothing = (date: string) => counts(date, [0, 0, 0, 0, 0, 0, 0, 0]);

const people = [
  ['Asha Rao', 'Science'],
  ['Vikram Shah', 'Mathematics'],
  ['Meera Krishnamurthy Iyer Subramaniam', 'Languages and Social Studies'],
  ['Joseph Mathew', 'Transport'],
  ['Farah Khan', null],
  ['Ravi Deshpande', 'Administration'],
  ['Lakshmi Nair', 'Primary'],
  ['Arjun Patel', 'Sports'],
] as const;
const person = (index: number) => ({
  employeeId: `staff-${index}`,
  name: people[index][0],
  department: people[index][1],
});
const leave = (index: number, from: number, to: number, halfDay = false): DashboardLeave => ({
  ...person(index),
  leaveId: `leave-${index}`,
  from: addDays(from),
  to: addDays(to),
  halfDay,
});

const cycle: PayrollCycle = {
  staffCount: 162,
  notCalculated: 6,
  toReview: 41,
  reviewed: 73,
  submitted: 24,
  issued: 12,
  paid: 6,
  underReview: 0,
  blockedCount: 17,
  missingAttendanceCount: 11,
  missingSalaryStructureCount: 4,
  policyConfigurationIssueCount: 2,
  blockingIssues: [
    { code: 'PAYROLL_DAY_COVERAGE_REQUIRED', count: 8 },
    { code: 'PF_MEMBERSHIP_REVIEW_REQUIRED', count: 5 },
    { code: 'MISSING_SALARY_STRUCTURE', count: 4 },
    { code: 'NO_ATTENDANCE', count: 3 },
    { code: 'PAYROLL_POLICY_CONFIGURATION', count: 2 },
    { code: 'NEW_UNKNOWN_BLOCKER', count: 1 },
  ],
  runState: 'Current',
  lastCalculatedAt: '2026-12-24T11:45:00Z',
};
const untouched: PayrollCycle = {
  ...cycle,
  notCalculated: 162,
  toReview: 0,
  reviewed: 0,
  submitted: 0,
  issued: 0,
  paid: 0,
  underReview: 0,
  blockedCount: 0,
  missingAttendanceCount: 0,
  missingSalaryStructureCount: 0,
  policyConfigurationIssueCount: 0,
  blockingIssues: [],
  runState: 'NotStarted',
  lastCalculatedAt: null,
};
const allPaid: PayrollCycle = { ...untouched, notCalculated: 0, paid: 162, runState: 'Current' };

export type Scenario = 'school' | 'quiet' | 'empty' | 'failed';

export const overview = (scenario: Scenario): OperationalOverview => {
  const failed = scenario === 'failed';
  const state = failed ? 'Failed' : 'Available';
  const quiet = scenario === 'quiet';
  const empty = scenario === 'empty';
  const summary = empty
    ? nothing(TODAY)
    : quiet
      ? counts(TODAY, [150, 2, 6, 0, 4, 0, 0, 0])
      : today;
  return {
    date: TODAY,
    asOfDate: TODAY,
    generatedAt,
    scopeLabel: 'All staff in the school',
    hrSetupReady: true,
    capabilities: { canOpenOnboarding: true } as OperationalOverview['capabilities'],
    attendanceState: state,
    summary: failed ? null : summary,
    trend: failed
      ? null
      : empty
        ? trend.map((day) => nothing(day.date))
        : [...trend.slice(0, 6), summary],
    workforceState: 'Available',
    workforce: empty
      ? { activeStaff: 0, teaching: 0, nonTeaching: 0, joinedThisMonth: 0 }
      : { activeStaff: 162, teaching: 118, nonTeaching: 44, joinedThisMonth: 3 },
    leaveState: state,
    leave: failed
      ? null
      : {
          pendingRequests: quiet || empty ? 0 : 7,
          oldestPendingDays: quiet || empty ? null : 6,
          pendingStartingSoon: quiet || empty ? 0 : 2,
          awayToday: empty ? 0 : 9,
          upcomingCount: empty ? 0 : 14,
          upcoming: empty
            ? []
            : [
                leave(0, -1, 3),
                leave(2, 0, 0, true),
                leave(3, 1, 2),
                leave(4, 4, 4),
                leave(6, 5, 9),
              ],
        },
    payrollState: state,
    payroll: failed
      ? null
      : empty
        ? { ...untouched, staffCount: 0, notCalculated: 0, month: '2026-12' }
        : { ...(quiet ? allPaid : cycle), month: '2026-12' },
    onboardingState: 'Available',
    onboarding: { readyCount: quiet || empty ? 0 : 2, inProgressCount: empty ? 0 : 5 },
    appraisalState: 'Available',
    appraisal: {
      pendingCount: empty ? 0 : 38,
      overdueCount: quiet || empty ? 0 : 4,
      nextDeadline: empty ? null : addDays(6),
    },
  } as OperationalOverview;
};

const departments = [
  'Science',
  'Mathematics',
  'Languages and Social Studies',
  'Primary',
  'Administration',
  'Transport',
  'Sports',
  'Library',
  'Arts',
  null,
];

export const attendance = (scenario: Scenario, date = TODAY): AttendanceDashboard => {
  const empty = scenario === 'empty';
  const selected = empty
    ? nothing(date)
    : { ...(trend.find((day) => day.date === date) ?? today), date };
  return {
    asOfDate: TODAY,
    generatedAt,
    scopeLabel: 'All staff in the school',
    summary: selected,
    trend: empty ? [selected] : trend,
    unavailableDates: scenario === 'failed' ? [date] : [],
    review: empty
      ? []
      : [
          {
            ...person(0),
            status: 'Present',
            flags: [{ code: 'IncompletePunch', message: 'Attendance has an incomplete punch.' }],
          },
          {
            ...person(2),
            status: 'NeedsSetup',
            flags: [{ code: 'NeedsSetup', message: 'No work calendar covers this date.' }],
          },
        ],
    absent: empty ? [] : [person(1), person(4), person(5)],
    notMarked: empty ? [] : [person(2), person(3), person(6), person(7), person(0)],
    groups: empty
      ? []
      : departments.map((name, index) => ({
          ...counts(date, [
            16 - index,
            index % 2,
            index % 3,
            (index * 2) % 5,
            index % 4 === 1 ? 2 : 0,
            1,
            0,
            0,
          ]),
          name,
        })),
  } as unknown as AttendanceDashboard;
};

export const payroll = (scenario: Scenario, month: string): PayrollOverview => ({
  month,
  generatedAt,
  capabilities: { canViewCycle: true, canViewWorkingAmounts: true, canViewIssuedAmounts: true },
  cycle: scenario === 'quiet' ? allPaid : scenario === 'empty' ? untouched : cycle,
  amounts:
    scenario === 'empty'
      ? { workingNetPay: null, issuedNetPay: 0, paidNetPay: 0, underReviewNetPay: 0 }
      : scenario === 'quiet'
        ? { workingNetPay: 7245600.5, issuedNetPay: 7245600.5, paidNetPay: 7245600.5, underReviewNetPay: 0 }
        : { workingNetPay: 7245600.5, issuedNetPay: 812450.75, paidNetPay: 264300, underReviewNetPay: 0 },
  trend: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((key, index) => ({
    month: key,
    staffCount: scenario === 'empty' || index === 0 ? 0 : index === 5 ? 18 : 155 + index,
    netPay:
      scenario === 'empty' || index === 0
        ? 0
        : index === 5
          ? 812450.75
          : 6900000 + index * 81250.25,
  })),
});

export const teamLeave = (scenario: Scenario): LeaveTeamOverview => {
  const none = scenario === 'quiet' || scenario === 'empty';
  const away = [9, 6, 0, 8, 7, 5, 4, 12, 0, 3, 3, 2, 2, 1];
  return {
    asOfDate: TODAY,
    generatedAt,
    staffCount: 162,
    pendingCount: none ? 0 : 7,
    oldestPendingDays: none ? null : 6,
    pendingStartingSoon: none ? 0 : 2,
    awayToday: scenario === 'empty' ? 0 : 9,
    pending: none
      ? []
      : [leave(1, 0, 1), leave(7, 2, 2, true), leave(5, 6, 9), leave(2, 8, 12), leave(4, 12, 12)],
    upcomingCount: scenario === 'empty' ? 0 : 23,
    upcoming: scenario === 'empty' ? [] : [leave(0, -1, 3), leave(3, 1, 2), leave(6, 5, 9)],
    days: away.map((value, index) => ({
      date: addDays(index),
      away: scenario === 'empty' ? 0 : value,
      halfDay: scenario === 'empty' ? 0 : Math.floor(value / 4),
    })),
  };
};
