import type {
  PayrollCycle,
  OperationalOverview,
  DashboardSectionState,
} from 'src/redux/hr/hrOperationalDashboardApi';

import {
  plural,
  formatMonth,
  formatDayMonth,
  type AttentionItem,
} from 'src/screens/hr/components/dashboard';

export type DashboardLinks = {
  attendance?: string;
  markAttendance?: string;
  leaveRequests?: string;
  leaveCenter?: string;
  payroll?: string;
  onboarding?: string;
  appraisals?: string;
  staff?: string;
};

/** The one step that moves this payroll month forward, or nothing while no one has to act. */
function payrollNextStep(
  cycle: PayrollCycle,
  month: string
): Omit<AttentionItem, 'id' | 'href'> | undefined {
  const { runState, notCalculated, toReview, reviewed, submitted, issued, blockedCount } = cycle;
  const unissued = notCalculated + toReview + reviewed + submitted;
  if (unissued > 0) {
    if (runState === 'Calculating') return undefined;
    if (runState === 'Failed')
      return {
        urgency: 'soon',
        icon: 'mdi:cash-remove',
        title: `${month} payroll did not calculate`,
        detail: 'Run it again before anyone reviews the month.',
      };
    if (runState === 'OutOfDate')
      return {
        urgency: 'soon',
        icon: 'mdi:cash-sync',
        title: `Recalculate ${month} payroll`,
        detail: 'Records changed after the last calculation, so its figures may be wrong.',
      };
    if (toReview > 0)
      return {
        urgency: 'soon',
        icon: 'mdi:cash-check',
        title: `Review pay for ${plural(toReview, 'staff member')}`,
        detail: `${month} payroll is calculated and waiting for review.`,
      };
    if (notCalculated > 0)
      return {
        urgency: runState === 'NotStarted' ? 'later' : 'soon',
        icon: 'mdi:calculator-variant-outline',
        title: `Calculate pay for ${plural(notCalculated, 'staff member')}`,
        detail: `They have no ${month} figures yet.`,
      };
    if (submitted > 0)
      return {
        urgency: 'soon',
        icon: 'mdi:cash-clock',
        title: `Pay for ${plural(submitted, 'staff member')} needs approval`,
        detail: `${month} payslips are issued after an approver signs off.`,
      };
    if (blockedCount > 0) return undefined;
    return {
      urgency: 'soon',
      icon: 'mdi:cash-lock',
      title: `Lock pay for ${plural(reviewed, 'staff member')}`,
      detail: `${month} pay is reviewed and ready to lock.`,
    };
  }
  if (cycle.underReview > 0)
    return {
      urgency: 'soon',
      icon: 'mdi:cash-clock',
      title: `Check ${plural(cycle.underReview, 'salary payment')} under review`,
      detail: `Finance needs to verify the disputed transfers for ${month}.`,
    };
  if (issued > 0)
    return {
      urgency: 'later',
      icon: 'mdi:cash-fast',
      title: `Record payment for ${plural(issued, 'payslip')}`,
      detail: `They are issued for ${month} but not marked as paid.`,
    };
  return undefined;
}

/**
 * Ranks work by what goes wrong if it waits: people affected today first, then this month's
 * payroll, then open queues. Every item needs a loaded section, so failures never look like zero.
 */
export function buildAttentionItems(
  data: OperationalOverview,
  links: DashboardLinks
): AttentionItem[] {
  const items: AttentionItem[] = [];
  const { leave, appraisal, onboarding, summary } = data;
  const payroll = data.payrollState === 'Available' ? data.payroll : undefined;
  const payrollMonth = payroll ? formatMonth(payroll.month) : '';
  const payrollStep = payroll && payrollNextStep(payroll, payrollMonth);
  const payrollItem = payrollStep && {
    id: 'payroll-next-step',
    href: links.payroll,
    ...payrollStep,
  };

  if (data.leaveState === 'Available' && leave && leave.pendingStartingSoon > 0)
    items.push({
      id: 'leave-soon',
      urgency: 'now',
      icon: 'mdi:calendar-alert-outline',
      href: links.leaveRequests,
      title: `Decide ${plural(leave.pendingStartingSoon, 'leave request')}`,
      detail: `${leave.pendingStartingSoon === 1 ? 'It starts' : 'They start'} within two days or ${leave.pendingStartingSoon === 1 ? 'has' : 'have'} already started.`,
    });

  if (data.attendanceState === 'Available' && summary?.date === data.asOfDate) {
    if (summary.notMarked > 0)
      items.push({
        id: 'attendance-unmarked',
        urgency: 'now',
        icon: 'mdi:clipboard-text-clock-outline',
        href: links.markAttendance ?? links.attendance,
        title: `Mark attendance for ${plural(summary.notMarked, 'staff member')}`,
        detail: 'No attendance is recorded for them today.',
      });
    // Staff without a work calendar are flagged too, but that is a setup task listed further down.
    const conflicts = Math.max(0, summary.needsReview - summary.needsSetup);
    if (conflicts > 0)
      items.push({
        id: 'attendance-review',
        urgency: 'now',
        icon: 'mdi:account-alert-outline',
        href: links.attendance,
        title: `Check ${plural(conflicts, 'attendance record')}`,
        detail: 'They are incomplete or conflict with leave, punches or the work calendar.',
      });
  }

  if (payroll && payroll.blockedCount > 0 && payroll.runState !== 'Failed')
    items.push({
      id: 'payroll-blocked',
      urgency: 'soon',
      icon: 'mdi:cash-lock',
      href: links.payroll,
      title: `Fix payroll issues for ${plural(payroll.blockedCount, 'staff member')}`,
      detail: `${payrollMonth} cannot be locked for them until this is resolved.`,
    });
  if (payrollItem?.urgency === 'soon') items.push(payrollItem);

  if (data.appraisalState === 'Available' && appraisal && appraisal.overdueCount > 0)
    items.push({
      id: 'appraisals-overdue',
      urgency: 'soon',
      icon: 'mdi:clipboard-alert-outline',
      href: links.appraisals,
      title: `Follow up on ${plural(appraisal.overdueCount, 'overdue appraisal')}`,
      detail: appraisal.nextDeadline
        ? `The next deadline is ${formatDayMonth(appraisal.nextDeadline)}.`
        : 'Their deadline has passed.',
    });

  const waiting =
    data.leaveState === 'Available' && leave
      ? Math.max(0, leave.pendingRequests - leave.pendingStartingSoon)
      : 0;
  if (waiting > 0)
    items.push({
      id: 'leave-pending',
      urgency: 'later',
      icon: 'mdi:calendar-clock-outline',
      href: links.leaveRequests,
      title: `${plural(waiting, leave?.pendingStartingSoon ? 'more leave request' : 'leave request')} to decide`,
      detail: leave?.oldestPendingDays
        ? `The oldest request has waited ${plural(leave.oldestPendingDays, 'day')}.`
        : 'All of them arrived today.',
    });

  if (data.onboardingState === 'Available' && onboarding && onboarding.readyCount > 0)
    items.push({
      id: 'onboarding-ready',
      urgency: 'later',
      icon: 'mdi:account-plus-outline',
      href: links.onboarding,
      title: `Onboard ${plural(onboarding.readyCount, 'new staff member')}`,
      detail: `${onboarding.readyCount === 1 ? 'Their application is' : 'Their applications are'} complete and ready to finalize.`,
    });

  if (payrollItem?.urgency === 'later') items.push(payrollItem);

  if (
    data.attendanceState === 'Available' &&
    summary?.date === data.asOfDate &&
    summary.needsSetup > 0
  )
    items.push({
      id: 'calendar-setup',
      urgency: 'later',
      icon: 'mdi:calendar-question-outline',
      href: links.attendance,
      title: `Set a work calendar for ${plural(summary.needsSetup, 'staff member')}`,
      detail: 'Their working days are unknown, so attendance cannot be judged.',
    });

  return items;
}

const sections = [
  ['attendanceState', 'attendance'],
  ['leaveState', 'leave'],
  ['payrollState', 'payroll'],
  ['appraisalState', 'appraisals'],
  ['onboardingState', 'onboarding'],
] as const;

const sectionsIn = (data: OperationalOverview, state: DashboardSectionState) =>
  sections.filter(([key]) => data[key] === state).map(([, label]) => label);

/** Checks that broke and may work on the next refresh. */
export const failedChecks = (data: OperationalOverview) => sectionsIn(data, 'Failed');

/** Checks this account cannot run, apart from onboarding when it is not this person's job. */
export const unavailableChecks = (data: OperationalOverview) =>
  sectionsIn(data, 'Unavailable').filter(
    (label) => label !== 'onboarding' || data.capabilities.canOpenOnboarding
  );

export const hasCheckedSections = (data: OperationalOverview) =>
  sectionsIn(data, 'Available').length > 0;
