import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';

const statuses = {
  Assigned: { label: 'Assigned', color: 'success' },
  Unassigned: { label: 'Not assigned', color: 'default' },
  Selected: { label: 'Pending finance', color: 'default' },
  Prepared: { label: 'Prepared in admission', color: 'default' },
  NeedsAttention: { label: 'Needs attention', color: 'warning' },
} as const;

export function getFinanceFeeStatus(status: AssignmentContext['status'] | undefined) {
  return status ? statuses[status] : ({ label: 'Unavailable', color: 'default' } as const);
}
