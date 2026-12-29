import type { PayrollCycle, DashboardCounts } from 'src/redux/hr/hrOperationalDashboardApi';

import { it, expect, describe } from 'vitest';

import { payrollSegments, describePayrollCycle } from './payroll-view';
import { formatShare, formatMonth, formatDayMonth, formatLeaveDates } from './format';
import {
  attendedStaff,
  expectedStaff,
  attendanceStrip,
  attendanceDayState,
  attendanceSegments,
} from './attendance-view';

const day = (overrides: Partial<DashboardCounts> = {}): DashboardCounts => ({
  date: '2026-10-01',
  staffCount: 0,
  present: 0,
  absent: 0,
  onLeave: 0,
  halfDay: 0,
  notMarked: 0,
  notScheduled: 0,
  needsSetup: 0,
  needsReview: 0,
  ...overrides,
});
const cycle = (overrides: Partial<PayrollCycle> = {}): PayrollCycle => ({
  staffCount: 10,
  notCalculated: 0,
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
  runState: 'Current',
  ...overrides,
});

describe('attendance summary', () => {
  it('leaves people on leave, off shift or without a calendar out of the rate', () => {
    const counts = day({
      staffCount: 20,
      present: 8,
      halfDay: 1,
      absent: 1,
      onLeave: 4,
      notScheduled: 5,
      needsSetup: 1,
    });
    expect(attendedStaff(counts)).toBe(9);
    expect(expectedStaff(counts)).toBe(10);
    expect(formatShare(attendedStaff(counts), expectedStaff(counts))).toBe('90%');
  });

  it('accounts for every scheduled person exactly once in the split', () => {
    const counts = day({
      staffCount: 15,
      present: 5,
      halfDay: 4,
      onLeave: 3,
      notMarked: 2,
      absent: 1,
    });
    expect(attendanceSegments(counts).reduce((sum, { value }) => sum + value, 0)).toBe(15);
  });

  it.each([
    ['no-staff', {}],
    ['day-off', { staffCount: 5, notScheduled: 5 }],
    ['day-off', { staffCount: 100, notScheduled: 99, needsSetup: 1 }],
    ['needs-setup', { staffCount: 5, notScheduled: 2, needsSetup: 3 }],
    ['not-started', { staffCount: 5, notMarked: 4, onLeave: 1 }],
    ['marked', { staffCount: 5, notMarked: 4, absent: 1 }],
    ['all-away', { staffCount: 5, onLeave: 5 }],
  ] as const)('reads the day as %s', (state, counts) => {
    expect(attendanceDayState(day(counts))).toBe(state);
  });

  it('states why a day has no column and keeps one scale across days', () => {
    const { days, max } = attendanceStrip(
      [
        day({ date: '2026-10-01', staffCount: 12, present: 9, onLeave: 3 }),
        day({ date: '2026-10-02', staffCount: 12, notScheduled: 12 }),
        day({ date: '2026-10-03' }),
      ],
      ['2026-10-03']
    );
    expect(max).toBe(12);
    expect(days.map(({ note }) => note)).toEqual([
      undefined,
      'Not a working day',
      'Academic year unavailable',
    ]);
  });
});

describe('shares and dates', () => {
  it('never rounds an incomplete share to 100% or a real one to 0%', () => {
    expect(formatShare(999, 1000)).toBe('99%');
    expect(formatShare(1, 1000)).toBe('<1%');
    expect(formatShare(0, 10)).toBe('0%');
    expect(formatShare(10, 10)).toBe('100%');
    expect(formatShare(0, 0)).toBeNull();
  });

  it('reads school dates in IST and describes leave relative to today', () => {
    const leave = { from: '2026-12-24', to: '2026-12-28', halfDay: false };
    expect(formatDayMonth('2026-12-01')).toBe('1 Dec');
    expect(formatMonth('2026-12')).toBe('December 2026');
    expect(formatLeaveDates(leave, '2026-12-25')).toBe('Until 28 Dec');
    expect(formatLeaveDates(leave, '2026-12-28')).toBe('Today');
    expect(formatLeaveDates(leave, '2026-12-20')).toBe('24 Dec to 28 Dec');
    expect(
      formatLeaveDates({ from: '2026-12-26', to: '2026-12-26', halfDay: true }, '2026-12-25')
    ).toBe('26 Dec, half day');
  });
});

describe('payroll progress', () => {
  it('accounts for every person exactly once', () => {
    const value = cycle({
      notCalculated: 1,
      toReview: 2,
      reviewed: 1,
      submitted: 3,
      issued: 1,
      underReview: 1,
      paid: 1,
    });
    expect(payrollSegments(value).reduce((sum, segment) => sum + segment.value, 0)).toBe(10);
  });

  it.each([
    [{ staffCount: 0 }, 'No staff are eligible for payroll this month.'],
    [{ paid: 10 }, 'Everyone is paid for this month.'],
    [{ issued: 1, paid: 9 }, 'All payslips are issued. 1 payment left to record.'],
    [{ underReview: 1, paid: 9 }, 'All payslips are issued. 1 payment is under review.'],
    [
      { issued: 1, underReview: 2, paid: 7 },
      'All payslips are issued. 2 payments are under review. 1 payment left to record.',
    ],
    [
      { notCalculated: 10, runState: 'NotStarted' },
      'Payroll has not been calculated for this month.',
    ],
    [{ toReview: 10, blockedCount: 1 }, '1 staff member has an issue that blocks locking.'],
    [{ toReview: 2, reviewed: 8 }, '2 staff members still need review.'],
    [{ submitted: 10 }, '10 staff members are waiting for approval.'],
    [{ reviewed: 1, issued: 9 }, '1 staff member is reviewed and not locked yet.'],
  ] as [Partial<PayrollCycle>, string][])('describes %o', (overrides, message) => {
    expect(describePayrollCycle(cycle(overrides))).toBe(message);
  });

  it('asks for a recalculation before trusting reviews of outdated figures', () => {
    expect(describePayrollCycle(cycle({ reviewed: 10, runState: 'OutOfDate' }))).toMatch(
      /Recalculate before reviewing or locking/
    );
  });
});
