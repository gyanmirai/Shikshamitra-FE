import type { PayrollApprovalSettings } from 'src/redux/runPayroll/payroll-approval-api';

import { PAYROLL_ISSUE_LABELS as ISSUE_LABELS } from 'src/constants/payroll-issues';

import { isPayrollReviewBlocked } from './payroll-register-row';

import type { PayrollRow } from './payroll-register-row';
import type { usePayrollPreviewRun } from './use-payroll-preview-run';

type RegisterContext = {
  preview: Pick<
    ReturnType<typeof usePayrollPreviewRun>,
    'isCurrent' | 'isStale' | 'isPreparing' | 'fetching' | 'error' | 'registerCriteria'
  >;
  canLockPayroll: boolean;
  canReviewPayroll: boolean;
  canSubmitPayroll: boolean;
  payrollActionBusy: boolean;
  registerBusy: boolean;
  isDataForSelectedMonth: boolean;
  approvalMode?: PayrollApprovalSettings['mode'];
  tableData: PayrollRow[];
  selectedRows: PayrollRow[];
  selectableRows: PayrollRow[];
  lockableIds: string[];
  selectedPendingIds: string[];
  selectedReviewedIds: string[];
  sendableRows: Pick<PayrollRow, 'id' | 'netSalary'>[];
};

function getLockGuidance({
  preview,
  canLockPayroll,
  canReviewPayroll,
  payrollActionBusy,
  selectableRows,
  tableData,
  selectedRows,
  selectedReviewedIds,
  lockableIds,
}: RegisterContext) {
  if (!canLockPayroll && !canReviewPayroll)
    return 'You do not have permission to lock payroll. Contact an HR administrator to review your access.';
  if (payrollActionBusy)
    return 'A payroll action is in progress. Wait for it to finish before locking.';
  if (!preview.isCurrent) {
    if (preview.isPreparing)
      return 'Payroll preview is being prepared. Wait for the current rows before locking.';
    if (preview.fetching)
      return 'Payroll rows are loading. Wait for the current page before locking.';
    if (preview.error)
      return 'Payroll preview is unavailable. Retry the preview before reviewing or locking.';
    return 'Load a current payroll preview before reviewing or locking.';
  }
  if (!selectableRows.length)
    return tableData.length
      ? 'These payroll rows are already locked.'
      : 'No staff rows are available on this page. Check the month and filters.';
  if (!selectedRows.length)
    return 'Check staff salaries and issues, then select the rows to review or finalize.';
  if (!selectedReviewedIds.length)
    return canReviewPayroll
      ? 'Mark the selected pending rows reviewed after checking their amounts and issues.'
      : 'The selected rows need review. Ask an authorized payroll reviewer to review them first.';
  if (!canLockPayroll) return 'A user with payroll lock access can finalize reviewed rows.';
  if (!lockableIds.length) {
    const labels = [
      ...new Set(
        selectedRows
          .filter((row) => row.status === 'REVIEWED')
          .flatMap((row) =>
            row.issueCodes
              .filter((code) => ISSUE_LABELS[code]?.severity === 'CRITICAL')
              .map((code) => ISSUE_LABELS[code].label)
          )
      ),
    ];
    return `Locking is blocked: ${labels.join(' ')} Marking reviewed does not resolve these issues. Open staff details to review the blockers.`;
  }
  return `Ready to lock: ${lockableIds.length} row(s) from your selection of ${selectedRows.length}. Pending rows and rows with critical issues will remain unlocked.`;
}

export function getRegisterGuidance(context: RegisterContext) {
  const {
    preview,
    registerBusy,
    isDataForSelectedMonth,
    selectableRows,
    tableData,
    approvalMode,
    canSubmitPayroll,
    sendableRows,
    payrollActionBusy,
    canReviewPayroll,
    canLockPayroll,
    selectedRows,
    lockableIds,
    selectedPendingIds,
  } = context;
  if (registerBusy || preview.error || preview.isStale || !isDataForSelectedMonth) return null;
  if (approvalMode === 'Paused') return null;
  if (!selectedRows.length && tableData.length && preview.isCurrent && canReviewPayroll) {
    if (preview.registerCriteria?.reviewState === 'RECHECK')
      return 'Check the recalculated amounts and issues before marking these staff reviewed again.';
    if (
      preview.registerCriteria?.reviewState === 'BLOCKED' ||
      preview.registerCriteria?.issueClass === 'CRITICAL' ||
      (preview.registerCriteria?.issueCode && tableData.some((row) => row.issueSeverity === 'CRITICAL'))
    )
      return 'Open staff details to check the blockers. Fix the underlying issues, then recalculate payroll.';
  }
  if (!selectableRows.length && tableData.some(isPayrollReviewBlocked)) return null;
  if (approvalMode === 'Combined') {
    if (!canReviewPayroll && !canSubmitPayroll)
      return 'Open Approval progress to check your assigned batches.';
    if (!preview.isCurrent || payrollActionBusy) return 'Wait for the current payroll rows.';
    if (sendableRows.length && canSubmitPayroll)
      return `${sendableRows.length} of ${selectedRows.length} selected staff ready for section review. Principal approval follows automatically.`;
    if (selectedPendingIds.length) return 'Check the selected staff and mark them reviewed.';
    if (selectedRows.some((row) => row.hasPendingSectionReview))
      return 'Review is already in progress. Check Approval progress for the next decision.';
    return 'Select reviewed staff to send for section review. Only the final approver can issue payslips.';
  }
  if (
    approvalMode === 'SectionReview' &&
    canSubmitPayroll &&
    sendableRows.length &&
    preview.isCurrent &&
    !payrollActionBusy
  ) {
    return 'Send reviewed staff for section review. Check the section batches before locking payroll.';
  }
  if (approvalMode !== 'Active') return getLockGuidance(context);
  if (!canReviewPayroll && !canSubmitPayroll)
    return canLockPayroll
      ? 'Open Approval batches to review staff and salary amounts before finalizing.'
      : 'Open Approval batches to view submitted payroll.';
  if (!selectedRows.length) return 'Check salary amounts and issues, then select staff to review.';
  if (!preview.isCurrent || payrollActionBusy) return 'Wait for the current payroll rows.';
  if (lockableIds.length && canSubmitPayroll && approvalMode === 'Active') {
    const remaining = selectedRows.length - lockableIds.length;
    return `${lockableIds.length} of ${selectedRows.length} selected staff ready for approval.${
      remaining ? ' The other staff will stay pending.' : ''
    }`;
  }
  if (selectedPendingIds.length)
    return 'Mark the selected staff reviewed after checking their amounts.';
  if (!lockableIds.length)
    return 'Resolve the blocking issues before sending these staff for approval.';
  return 'The selected staff are reviewed and ready for approval.';
}
