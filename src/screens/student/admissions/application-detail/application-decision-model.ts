import type { AdmissionDecisionAction } from './use-admission-application-decisions';

export const ADMISSION_DECISION_ACTION_LABELS: Record<AdmissionDecisionAction, string> = {
  approve: 'Approve',
  reject: 'Reject',
  waitlist: 'Waitlist',
  reconsider: 'Reconsider Admission',
};

export const admissionDecisionRequiresReason = (action: AdmissionDecisionAction | null) =>
  action === 'reject' || action === 'waitlist' || action === 'reconsider';
