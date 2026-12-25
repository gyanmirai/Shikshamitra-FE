import type { ReactNode } from 'react';
import type { PayrollBatch } from 'src/redux/runPayroll/payroll-approval-api';

import { useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useSubmitPayrollMutation,
  useResolvePayrollSubmissionMutation,
  useSubmitPayrollSectionReviewsMutation,
} from 'src/redux/runPayroll/payroll-approval-api';

import { PayrollFundingFields, usePayrollFunding } from './payroll-funding';
import { actionLabels, type Handoff, type Decision } from './payroll-approval-guards';

export type Feedback = {
  kind: 'error' | 'success' | 'warning';
  text: string;
  workflowIssue?: boolean;
};

function approvalError(error: unknown): Feedback {
  const code = parseApiProblemDetail(error).errorCode;
  return {
    kind: 'error',
    text:
      code === 'Finance:PayrollInsufficientBalance'
        ? 'Insufficient bank balance. Please select another bank account with sufficient funds.'
        : code === 'Finance:PayrollOpeningBalanceRequired'
          ? 'Configure the bank opening balance in Finance settings or choose another account.'
          : code === 'PAYROLL_SECTION_ROUTE_MISSING'
        ? 'Some selected staff have no configured school section. Check their assignments or ask a workflow manager to add the section.'
        : code === 'PAYROLL_SECTION_ROUTE_AMBIGUOUS'
          ? 'Some selected staff match several configured school sections. Resolve their assignments before sending them for review.'
          : normalizeHrFailure(error).message,
    workflowIssue: [
      'PAYROLL_APPROVER_UNAVAILABLE',
      'PAYROLL_WORKFLOW_NOT_ACTIVE',
      'PAYROLL_SECTION_ROUTE_MISSING',
      'PAYROLL_SECTION_ROUTE_AMBIGUOUS',
    ].includes(code ?? ''),
  };
}

type ConfirmationProps = {
  warning?: string;
  feedbackAlert: ReactNode;
  setFeedback: (feedback?: Feedback) => void;
  onClose: () => void;
};

function useApprovalCommand(setFeedback: ConfirmationProps['setFeedback']) {
  const attempt = useRef<{ input: string; key: string } | null>(null);
  const busy = useRef(false);
  return async (input: string, execute: (key: string) => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      setFeedback();
      if (attempt.current?.input !== input) {
        attempt.current = { input, key: crypto.randomUUID() };
      }
      await execute(attempt.current.key);
    } catch (caught) {
      setFeedback(approvalError(caught));
    } finally {
      busy.current = false;
    }
  };
}

export function HandoffDialog({
  send,
  batches,
  warning,
  refreshing,
  feedbackAlert,
  setFeedback,
  onClose,
  onSent,
}: ConfirmationProps & {
  send: Handoff;
  batches: PayrollBatch[];
  refreshing: boolean;
  onSent: (id: string) => void;
}) {
  const [previousSubmissionId, setPreviousSubmissionId] = useState('');
  const [submit, submitState] = useSubmitPayrollMutation();
  const [submitSections, sectionSubmitState] = useSubmitPayrollSectionReviewsMutation();
  const submitting = submitState.isLoading || sectionSubmitState.isLoading;
  const sectionMode = send.settings.mode === 'SectionReview';
  const previous = batches.filter(
    (batch) => !batch.allowedActions.length && ['Returned', 'Withdrawn'].includes(batch.state)
  );
  const previousUnavailable =
    previousSubmissionId &&
    (refreshing || !previous.some((batch) => batch.id === previousSubmissionId));
  const blocked =
    warning || (previousUnavailable && 'Check the previous batch or select New batch.');
  const run = useApprovalCommand(setFeedback);
  const sendSelected = () => {
    if (blocked || submitting) return;
    run(previousSubmissionId, async (commandKey) => {
      const request = {
        ...send.period,
        previewRunId: send.selection.previewRunId,
        employeeIds: send.selection.employeeIds,
        expectedSettingsVersion: send.settings.version,
        commandKey,
      };
      const results = sectionMode
        ? await submitSections(request).unwrap()
        : [
            await submit({
              ...request,
              selfFinalize: send.selfFinalize,
              previousSubmissionId: previousSubmissionId || undefined,
            }).unwrap(),
          ];
      onSent(results[0]?.id ?? '');
      setFeedback({
        kind: 'success',
        text: sectionMode
          ? `Sent ${results.length} ${results.length === 1 ? 'batch' : 'batches'} for section review.`
          : send.selfFinalize
            ? 'Batch is ready for your final confirmation.'
            : 'Batch sent for approval.',
      });
    });
  };
  return (
    <CustomDialog
      open
      handleClose={onClose}
      disableClose={submitting}
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="sm"
      title={
        sectionMode
          ? 'Send Payroll for Section Review'
          : send.selfFinalize
            ? 'Prepare Self-Finalization'
            : 'Send Payroll for Approval'
      }
    >
      <DialogScrollContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography>
            {send.selection.employeeIds.length} reviewed staff ·{' '}
            {formatPayrollCurrency(send.selection.netPay)} net pay
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {sectionMode
              ? 'Staff are grouped by school section and sent to eligible reviewers. HR locks payroll after review.'
              : send.selfFinalize
                ? 'You will confirm the batch in Approval batches.'
                : 'The school’s designated principal or admin will receive this batch.'}
          </Typography>
          {!sectionMode && (previous.length > 0 || previousSubmissionId) && (
            <TextField
              select
              disabled={submitting}
              label="Resubmitting a previous batch?"
              value={previousSubmissionId}
              onChange={(event) => setPreviousSubmissionId(event.target.value)}
            >
              <MenuItem value="">New batch</MenuItem>
              {previous.map((batch) => (
                <MenuItem key={batch.id} value={batch.id}>
                  {batch.state} · {batch.staffCount} staff · {batch.id.slice(0, 8)}
                </MenuItem>
              ))}
            </TextField>
          )}
          {blocked && <Alert severity="warning">{blocked}</Alert>}
          {feedbackAlert}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button startIcon={<Iconify icon="mdi:close" />} onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          startIcon={<Iconify icon="mdi:send-outline" />}
          onClick={sendSelected}
          loading={submitting}
          disabled={Boolean(blocked)}
        >
          {send.selfFinalize ? 'Create batch for myself' : 'Confirm and send'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

export function DecisionDialog({
  confirmation,
  warning,
  feedbackAlert,
  setFeedback,
  onClose,
}: ConfirmationProps & { confirmation: Decision }) {
  const [reason, setReason] = useState('');
  const [resolve, resolveState] = useResolvePayrollSubmissionMutation();
  const reasonsRequired = confirmation.action === 'withdraw' || confirmation.action === 'return';
  const trimmed = reason.trim();
  const requiresFunding = confirmation.action === 'finalize' && !confirmation.batch.isStale;
  const funding = usePayrollFunding(confirmation.period.academicYearId, confirmation.batch.netPay, requiresFunding);
  const blocked = Boolean(warning) || (reasonsRequired && !trimmed) || (requiresFunding && !funding.canConfirm);
  const run = useApprovalCommand(setFeedback);
  const resolveBatch = () => {
    if (blocked || resolveState.isLoading) return;
    run(JSON.stringify([trimmed, requiresFunding ? funding.selectedId : null]), async (commandKey) => {
      const result = await resolve({
        id: confirmation.batch.id,
        action: confirmation.action,
        expectedVersion: confirmation.batch.version,
        commandKey,
        reason: trimmed || undefined,
        bankAccountId: requiresFunding ? funding.selectedId : undefined,
      }).unwrap();
      onClose();
      setFeedback(
        result.reasonCode === 'EvidenceChanged'
          ? {
              kind: 'warning',
              text: 'Payroll figures changed. The entire batch was returned to HR for fresh review.',
            }
          : {
              kind: 'success',
              text:
                result.state === 'Finalized'
                  ? `${result.staffCount} staff finalized.`
                  : `Batch ${result.state.toLowerCase()}.`,
            }
      );
    });
  };
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      disableCancel={resolveState.isLoading}
      icon="warning"
      title={
        confirmation.action === 'finalize' && confirmation.batch.isStale
          ? 'Return Changed Batch'
          : actionLabels[confirmation.action]
      }
      content={
        <Stack spacing={2}>
          <Typography>
            {confirmation.batch.staffCount} staff ·{' '}
            {formatPayrollCurrency(confirmation.batch.netPay)} net pay
          </Typography>
          {confirmation.action === 'finalize' && !confirmation.batch.isStale && (
            <Typography>
              Finalization issues payslips for everyone in this batch together.
            </Typography>
          )}
          {requiresFunding && <PayrollFundingFields funding={funding} disabled={resolveState.isLoading} />}
          {confirmation.action === 'review' && (
            <Typography>
              Mark this section’s payroll figures and payable days reviewed. HR will lock payroll.
            </Typography>
          )}
          {reasonsRequired && (
            <TextField
              required
              label="Reason"
              disabled={resolveState.isLoading}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              fullWidth
              multiline
            />
          )}
          {warning && <Alert severity="warning">{warning}</Alert>}
          {feedbackAlert}
        </Stack>
      }
      action={
        <Button
          variant="contained"
          onClick={resolveBatch}
          loading={resolveState.isLoading}
          disabled={blocked}
          startIcon={<Iconify icon="mdi:check" />}
        >
          {confirmation.action === 'finalize'
            ? confirmation.batch.isStale
              ? 'Return changed batch'
              : 'Confirm finalization'
            : actionLabels[confirmation.action]}
        </Button>
      }
    />
  );
}
