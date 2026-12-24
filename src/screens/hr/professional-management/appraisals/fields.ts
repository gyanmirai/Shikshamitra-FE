import type { Cycle, Relationship } from 'src/redux/hr/appraisals-api';

export const relationships: Record<Relationship, string> = {
  Peer: 'Peer',
  DirectReport: 'Direct report',
  Supervisor: 'Supervisor',
  Colleague: 'Colleague',
};

export const statuses = [
  'AwaitingReflection',
  'AwaitingReview',
  'AwaitingApproval',
  'AwaitingPublication',
  'Published',
  'Acknowledged',
  'Disputed',
  'Resolved',
];

export const statusLabel = (status: string) =>
  status.replace(/^Awaiting([A-Z])/, (_, first) => `Awaiting ${first.toLowerCase()}`);

export function criteriaError(criteria: Cycle['criteria']) {
  if (!criteria.length || criteria.length > 20) return 'Add between 1 and 20 criteria.';
  const names = new Set(criteria.map((item) => item.name.trim().toLowerCase()));
  if (names.has('') || names.size !== criteria.length)
    return 'Give each criterion a different name.';
  if (
    criteria.some(({ weight }) => !Number.isInteger(weight) || weight < 1) ||
    criteria.reduce((total, item) => total + item.weight, 0) !== 100
  )
    return 'Use positive whole numbers for weights. The total must be 100%.';
  return undefined;
}
export function cycleError({ criteria, assignments }: Pick<Cycle, 'criteria' | 'assignments'>) {
  return criteriaError(criteria) ?? assignmentError(assignments);
}

export function assignmentError(assignments: Cycle['assignments']) {
  if (!assignments.length || assignments.length > 100)
    return 'Add between 1 and 100 assignments per batch.';
  if (assignments.some((item) => item.employeeId === item.reviewerId))
    return 'Select a different reviewer.';
  if (new Set(assignments.map((item) => item.employeeId)).size !== assignments.length)
    return 'Assign each staff member only once.';
  if (
    assignments.some(
      ({ employeeId, reviewerId, contributors = [] }) =>
        contributors.length > 8 ||
        new Set([employeeId, reviewerId, ...contributors.map((item) => item.employeeId)]).size !==
          contributors.length + 2
    )
  )
    return 'Choose up to eight different contributors outside the review pair.';
  return undefined;
}
