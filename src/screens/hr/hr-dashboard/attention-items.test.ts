import type { PayrollCycle, OperationalOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { it, expect, describe } from 'vitest';
import { hrPermissions } from 'src/constants/hr-menus';

import { getDashboardLinks } from './dashboard-links';
import {
  failedChecks,
  unavailableChecks,
  hasCheckedSections,
  buildAttentionItems,
} from './attention-items';

const overview = {
  asOfDate: '2026-12-25',
  capabilities: { canOpenOnboarding: true },
  attendanceState: 'Available',
  summary: {
    date: '2026-12-25',
    staffCount: 10,
    present: 4,
    absent: 0,
    onLeave: 0,
    halfDay: 0,
    notMarked: 3,
    notScheduled: 0,
    needsSetup: 1,
    needsReview: 3,
  },
  leaveState: 'Available',
  leave: {
    pendingRequests: 5,
    oldestPendingDays: 4,
    pendingStartingSoon: 1,
    awayToday: 0,
    upcoming: [],
  },
  payrollState: 'Available',
  payroll: {
    month: '2026-12',
    staffCount: 10,
    notCalculated: 0,
    toReview: 6,
    reviewed: 4,
    submitted: 0,
    issued: 0,
    paid: 0,
    underReview: 0,
    blockedCount: 2,
    missingAttendanceCount: 2,
    missingSalaryStructureCount: 0,
    policyConfigurationIssueCount: 0,
    blockingIssues: [],
    runState: 'Current',
  },
  appraisalState: 'Available',
  appraisal: { pendingCount: 8, overdueCount: 1, nextDeadline: '2026-12-31' },
  onboardingState: 'Available',
  onboarding: { readyCount: 1, inProgressCount: 2 },
} as unknown as OperationalOverview;

const titles = (data: OperationalOverview) =>
  buildAttentionItems(data, {}).map(({ title }) => title);
const grants = (...names: string[]) => names.map((name) => ({ name, isGranted: true }));

describe('dashboard attention list', () => {
  it('puts work that affects people today before this month and open queues', () => {
    expect(titles(overview)).toEqual([
      'Decide 1 leave request',
      'Mark attendance for 3 staff members',
      'Check 2 attendance records',
      'Fix payroll issues for 2 staff members',
      'Review pay for 6 staff members',
      'Follow up on 1 overdue appraisal',
      '4 more leave requests to decide',
      'Onboard 1 new staff member',
      'Set a work calendar for 1 staff member',
    ]);
  });

  it.each(['Failed', 'Forbidden', 'Unavailable'] as const)(
    'adds nothing from sections that are %s',
    (state) => {
      const data = {
        ...overview,
        attendanceState: state,
        leaveState: state,
        payrollState: state,
        appraisalState: state,
        onboardingState: state,
      };
      expect(titles(data)).toEqual([]);
      expect(hasCheckedSections(data)).toBe(false);
      expect(failedChecks(data)).toHaveLength(state === 'Failed' ? 5 : 0);
      expect(unavailableChecks(data)).toHaveLength(state === 'Unavailable' ? 5 : 0);
    }
  );

  it.each([
    [{ runState: 'OutOfDate' }, 'Recalculate December 2026 payroll'],
    [{ runState: 'Failed' }, 'December 2026 payroll did not calculate'],
    [
      { runState: 'NotStarted', toReview: 0, reviewed: 0, notCalculated: 10 },
      'Calculate pay for 10 staff members',
    ],
    [{ toReview: 0, reviewed: 0, submitted: 10 }, 'Pay for 10 staff members needs approval'],
    [{ toReview: 0, reviewed: 10 }, 'Lock pay for 10 staff members'],
    [{ toReview: 0, reviewed: 0, issued: 4, paid: 6 }, 'Record payment for 4 payslips'],
    [
      { toReview: 0, reviewed: 0, issued: 1, underReview: 2, paid: 7 },
      'Check 2 salary payments under review',
    ],
    [{ runState: 'Calculating' }, undefined],
    [{ toReview: 0, reviewed: 0, paid: 10, runState: 'OutOfDate' }, undefined],
  ] as [Partial<PayrollCycle>, string | undefined][])(
    'names the one next payroll step for %o',
    (changes, title) => {
      const payroll = { ...overview.payroll!, blockedCount: 0, ...changes };
      const steps = buildAttentionItems({ ...overview, payroll }, {}).filter(
        ({ id }) => id === 'payroll-next-step'
      );
      expect(steps.map((step) => step.title)).toEqual(title ? [title] : []);
    }
  );

  it('does not report missing work calendars as conflicting attendance', () => {
    const summary = { ...overview.summary!, needsSetup: 100, needsReview: 100, notMarked: 0 };
    const listed = titles({ ...overview, summary });
    expect(listed).toContain('Set a work calendar for 100 staff members');
    expect(listed.some((title) => title.startsWith('Check'))).toBe(false);
  });

  it('counts requests plainly when none start soon', () => {
    const data = { ...overview, leave: { ...overview.leave!, pendingStartingSoon: 0 } };
    expect(titles(data)).toContain('5 leave requests to decide');
  });
});

describe('dashboard links', () => {
  it('offers no destination without a grant for it', () => {
    expect(Object.values(getDashboardLinks([])).filter(Boolean)).toEqual([]);
  });

  it('needs the module, view and add grants before linking to attendance marking', () => {
    const { root, markAttendance } = hrPermissions.attendance;
    const all = [root, `${markAttendance}.View`, `${markAttendance}.Add`];
    expect(getDashboardLinks(grants(...all)).markAttendance).toBe('/hr/manual-attendance');
    all.forEach((missing) =>
      expect(
        getDashboardLinks(grants(...all.filter((name) => name !== missing))).markAttendance
      ).toBeUndefined()
    );
  });

  it('opens the payroll page that the user’s own grant allows', () => {
    const { root, overview: page, dashboardView } = hrPermissions.payroll;
    expect(getDashboardLinks(grants(root, page)).payroll).toBe('/hr/payroll');
    expect(getDashboardLinks(grants(root, dashboardView)).payroll).toBe('/hr/payroll/dashboard');
    expect(getDashboardLinks(grants(dashboardView)).payroll).toBeUndefined();
  });
});
