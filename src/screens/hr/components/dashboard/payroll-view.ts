import type { PayrollCycle } from 'src/redux/hr/hrOperationalDashboardApi';

import { plural } from './format';

import type { Segment } from './segment-bar';

export const payrollSegments = (cycle: PayrollCycle): Segment[] => [
  { key: 'notCalculated', label: 'Not calculated', value: cycle.notCalculated, tone: 'neutral' },
  { key: 'toReview', label: 'To review', value: cycle.toReview, tone: 'pending' },
  { key: 'reviewed', label: 'Reviewed', value: cycle.reviewed, tone: 'done1' },
  { key: 'submitted', label: 'With approver', value: cycle.submitted, tone: 'done2' },
  { key: 'issued', label: 'Unpaid', value: cycle.issued, tone: 'done3' },
  { key: 'paid', label: 'Paid', value: cycle.paid, tone: 'done4' },
  ...(cycle.underReview > 0
    ? [
        {
          key: 'underReview',
          label: 'Under review',
          value: cycle.underReview,
          tone: 'negative' as const,
        },
      ]
    : []),
];

export const issuedPayslips = (cycle: PayrollCycle) =>
  cycle.issued + cycle.underReview + cycle.paid;

/** States where payroll stands without implying that locking or payment has already happened. */
export function describePayrollCycle(cycle: PayrollCycle): string {
  if (cycle.staffCount === 0) return 'No staff are eligible for payroll this month.';
  if (cycle.paid === cycle.staffCount) return 'Everyone is paid for this month.';
  if (issuedPayslips(cycle) === cycle.staffCount) {
    const summary = ['All payslips are issued.'];
    if (cycle.underReview > 0)
      summary.push(
        `${plural(cycle.underReview, 'payment')} ${cycle.underReview === 1 ? 'is' : 'are'} under review.`
      );
    if (cycle.issued > 0) summary.push(`${plural(cycle.issued, 'payment')} left to record.`);
    return summary.join(' ');
  }
  if (cycle.runState === 'Calculating') return 'Payroll is being calculated.';
  if (cycle.runState === 'Failed')
    return 'The last calculation failed. Open Run Payroll to try again.';
  if (cycle.runState === 'NotStarted') return 'Payroll has not been calculated for this month.';
  if (cycle.runState === 'OutOfDate')
    return 'Records changed after the last calculation. Recalculate before reviewing or locking.';
  if (cycle.blockedCount > 0)
    return `${plural(cycle.blockedCount, 'staff member')} ${cycle.blockedCount === 1 ? 'has' : 'have'} an issue that blocks locking.`;
  if (cycle.toReview > 0)
    return `${plural(cycle.toReview, 'staff member')} still ${cycle.toReview === 1 ? 'needs' : 'need'} review.`;
  if (cycle.submitted > 0)
    return `${plural(cycle.submitted, 'staff member')} ${cycle.submitted === 1 ? 'is' : 'are'} waiting for approval.`;
  return `${plural(cycle.reviewed, 'staff member')} ${cycle.reviewed === 1 ? 'is' : 'are'} reviewed and not locked yet.`;
}
