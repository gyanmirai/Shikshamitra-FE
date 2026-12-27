import type {
  PayrollBatch,
  PayrollMonth,
  PayrollBatchRow,
  PayrollBatchAction,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

export const actionLabels: Record<PayrollBatchAction, string> = {
  finalize: 'Finalize batch',
  withdraw: 'Withdraw batch',
  return: 'Return to HR',
  'return-stale': 'Return for fresh review',
  review: 'Mark section reviewed',
};

export type Selection = {
  employeeIds: string[];
  staffNames?: Record<string, string>;
  previewRunId: string;
  netPay: number;
};

export type ApprovalContext = {
  period: PayrollMonth;
  settings?: PayrollApprovalSettings;
};

export type DecisionReceipt = Pick<PayrollBatch, 'id' | 'version' | 'state' | 'returnedEmployeeIds'>;

// The inbox, staff and progress queries refresh independently after a successful decision.
// Only carry its status across older reads. Never confer actions or salary visibility.
export function withDecision(batch: PayrollBatch, receipt?: DecisionReceipt): PayrollBatch {
  if (
    !receipt ||
    batch.id !== receipt.id ||
    batch.version > receipt.version ||
    (batch.version === receipt.version && batch.state === receipt.state)
  ) {
    return batch;
  }
  return { ...batch, ...receipt, allowedActions: [] };
}

export type Handoff = ApprovalContext & {
  settings: PayrollApprovalSettings;
  selection: Selection;
  selfFinalize: boolean;
};

export type Decision = ApprovalContext & {
  action: PayrollBatchAction;
  batch: PayrollBatch;
  staff: Pick<
    PayrollBatchRow,
    'employeeId' | 'employeeName' | 'employeeIdentifier' | 'reviewSectionName' | 'reviewSectionId'
  >[];
};

export type SubmitAccess = {
  canSubmit: boolean;
  canSelfFinalize: boolean;
};

export function canHandoff(
  settings: PayrollApprovalSettings | undefined,
  access: SubmitAccess,
  selfFinalize: boolean
) {
  if (!settings || !access.canSubmit || settings.paused) return false;
  if (settings.mode === 'Combined') return !selfFinalize && Boolean(settings.approverId);
  if (settings.mode === 'SectionReview') return !selfFinalize;
  if (settings.mode !== 'Active') return false;
  return selfFinalize
    ? settings.allowSelfFinalization && access.canSelfFinalize
    : Boolean(settings.approverId);
}

function contextChanged(snapshot: ApprovalContext, current: ApprovalContext) {
  return (
    snapshot.period.month !== current.period.month ||
    snapshot.period.academicYearId !== current.period.academicYearId ||
    snapshot.settings?.mode !== current.settings?.mode ||
    snapshot.settings?.paused !== current.settings?.paused ||
    snapshot.settings?.version !== current.settings?.version
  );
}

export function handoffWarning(
  send: Handoff,
  current: ApprovalContext & SubmitAccess,
  selection: Selection | null
) {
  if (contextChanged(send, current) || send.settings.approverId !== current.settings?.approverId) {
    return 'Approval settings changed. Close this confirmation and start the handoff again.';
  }
  if (!canHandoff(current.settings, current, send.selfFinalize)) {
    return 'This handoff is no longer available. Close this confirmation and review payroll.';
  }
  const approved = send.selection;
  if (
    !selection ||
    approved.previewRunId !== selection.previewRunId ||
    approved.netPay !== selection.netPay ||
    approved.employeeIds.length !== selection.employeeIds.length ||
    approved.employeeIds.some((id, index) => id !== selection.employeeIds[index])
  ) {
    return 'The payroll selection changed. Close this confirmation and review the selected staff.';
  }
  return undefined;
}

export function matchesBatch(batch: PayrollBatch, other?: PayrollBatch) {
  return (
    batch.id === other?.id &&
    batch.version === other.version &&
    batch.state === other.state &&
    batch.isStale === other.isStale &&
    batch.staffCount === other.staffCount &&
    batch.salaryVisible === other.salaryVisible &&
    batch.cycleId === other.cycleId &&
    batch.stageId === other.stageId &&
    batch.netPay === other.netPay
  );
}

export function canDecide(
  batch: PayrollBatch,
  action: PayrollBatchAction,
  settings?: PayrollApprovalSettings
) {
  if (!batch.allowedActions.includes(action)) return false;
  if (batch.isStale && (action === 'review' || action === 'finalize')) return false;
  if (!settings && (!batch.stageId || !['return', 'review', 'return-stale'].includes(action)))
    return false;
  if (action === 'finalize' && (batch.stageId || !settings || !batch.salaryVisible)) return false;
  if (
    (settings?.paused || settings?.mode === 'Paused') &&
    (action === 'review' || action === 'finalize')
  )
    return false;
  return batch.state === 'Pending' || (batch.state === 'Waiting' && action === 'withdraw');
}

export function decisionWarning(
  decision: Decision,
  context: ApprovalContext,
  refreshing: boolean,
  detail?: PayrollBatch,
  summary?: PayrollBatch
) {
  if (refreshing) return 'Refreshing batch details. Wait for the latest figures.';
  if (contextChanged(decision, context)) {
    return 'Approval settings changed. Close this confirmation and review the batch again.';
  }
  const { batch, action } = decision;
  if (!matchesBatch(batch, detail) || !matchesBatch(batch, summary)) {
    return 'Batch changed or is unavailable. Close this confirmation and review the latest batch.';
  }
  if (
    !detail ||
    !summary ||
    !canDecide(detail, action, context.settings) ||
    !canDecide(summary, action, context.settings)
  ) {
    return 'This action is no longer available. Close this confirmation and review the batch.';
  }
  return undefined;
}
