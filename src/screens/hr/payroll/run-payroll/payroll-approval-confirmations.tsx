import type { ReactNode } from 'react';
import type { PayrollBatch } from 'src/redux/runPayroll/payroll-approval-api';

import { useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  useSubmitPayrollMutation,
  usePayrollReviewRoutesQuery,
  useResolvePayrollSubmissionMutation,
  useSubmitPayrollSectionReviewsMutation,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useUndecidedLeave } from './use-undecided-leave';
import { usePayrollFunding, PayrollFundingFields } from './payroll-funding';
import { actionLabels, type Handoff, type Decision } from './payroll-approval-guards';

export type Feedback = {
  kind: 'error' | 'success' | 'warning';
  text: string;
  workflowIssue?: boolean;
};

const correctionWarning =
  'Send corrections for one batch at a time. Select only returned staff from that batch and send new staff separately.';

function approvalError(error: unknown): Feedback {
  const code = parseApiProblemDetail(error).errorCode;
  if (code === 'PAYROLL_RESUBMISSION_INVALID') return { kind: 'error', text: correctionWarning };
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
  const combined = send.settings.mode === 'Combined';
  const sectionMode = send.settings.mode === 'SectionReview' || combined;
  const selected = new Set(send.selection.employeeIds);
  const corrections = combined
    ? batches.filter(
        (batch) =>
          batch.state === 'Waiting' && batch.returnedEmployeeIds?.some((id) => selected.has(id))
      )
    : [];
  const returned = new Set(corrections[0]?.returnedEmployeeIds);
  const mixed =
    corrections.length > 1 ||
    (corrections.length === 1 && send.selection.employeeIds.some((id) => !returned.has(id)));
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const routes = usePayrollReviewRoutesQuery(
    { ...send.period, employeeIds: send.selection.employeeIds },
    {
      skip: !combined || mixed,
      refetchOnMountOrArgChange: true,
    }
  );
  const choices = combined ? (routes.currentData ?? []) : [];
  const incomplete =
    combined &&
    (!routes.currentData ||
      routes.isFetching ||
      routes.isError ||
      choices.some(
        ({ employeeId, stages }) => !stages.some((stage) => stage.id === assignments[employeeId])
      ));
  const previous = batches.filter(
    (batch) => !batch.allowedActions.length && ['Returned', 'Withdrawn'].includes(batch.state)
  );
  const previousUnavailable =
    previousSubmissionId &&
    (refreshing || !previous.some((batch) => batch.id === previousSubmissionId));
  const blocked =
    warning ||
    (combined && refreshing && 'Checking current approval batches.') ||
    (mixed && correctionWarning) ||
    (previousUnavailable && 'Check the previous batch or select New batch.');
  const undecidedLeave = useUndecidedLeave({
    source: 'previews',
    id: send.selection.previewRunId,
    employeeIds: send.selection.employeeIds,
  });
  const run = useApprovalCommand(setFeedback);
  const sendSelected = () => {
    if (blocked || submitting || incomplete || undecidedLeave.checking) return;
    const sectionAssignments = choices.length
      ? Object.fromEntries(choices.map(({ employeeId }) => [employeeId, assignments[employeeId]]))
      : undefined;
    run(JSON.stringify([previousSubmissionId, sectionAssignments]), async (commandKey) => {
      const request = {
        ...send.period,
        previewRunId: send.selection.previewRunId,
        employeeIds: send.selection.employeeIds,
        expectedSettingsVersion: send.settings.version,
        commandKey,
      };
      const results = sectionMode
        ? await submitSections({ ...request, sectionAssignments }).unwrap()
        : [
            await submit({
              ...request,
              selfFinalize: send.selfFinalize,
              previousSubmissionId: previousSubmissionId || undefined,
            }).unwrap(),
          ];
      const summary = combined ? results.find((batch) => !batch.stageId) : undefined;
      onSent(summary?.id ?? results[0]?.id ?? '');
      setFeedback({
        kind: 'success',
        text: combined
          ? 'Payroll submitted. Check Approval progress for the next decision.'
          : sectionMode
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
            {combined
              ? 'All required section reviews must be complete before payroll goes automatically to the principal. Approving the consolidated batch issues payslips.'
              : sectionMode
                ? 'Staff are grouped by school section and sent to eligible reviewers. HR locks payroll after review.'
                : send.selfFinalize
                  ? 'You will confirm the batch in Approval batches.'
                  : 'The school’s designated principal or admin will receive this batch.'}
          </Typography>
          {corrections.length === 1 && !mixed && (
            <Alert severity="info">
              Resubmitting {selected.size} of {returned.size} returned staff. The original batch
              stays together. Pending reviews and any changed staff will be checked again.
            </Alert>
          )}
          {combined && routes.isFetching && (
            <Typography role="status">Checking staff sections…</Typography>
          )}
          {combined && routes.isError && (
            <Alert
              severity="error"
              action={<Button onClick={() => routes.refetch()}>Retry</Button>}
            >
              Staff sections could not be checked.
            </Alert>
          )}
          {choices.length > 0 && (
            <Typography>
              Choose one review section for each staff member with multiple assignments.
            </Typography>
          )}
          {choices.map(({ employeeId, stages }) => (
            <CustomSelect
              key={employeeId}
              required
              label={`Review section for ${send.selection.staffNames?.[employeeId] ?? 'staff member'}`}
              value={assignments[employeeId] ?? ''}
              options={stages}
              labelKey="name"
              valueKey="id"
              disabled={submitting || routes.isFetching || routes.isError}
              onChange={(stage) =>
                setAssignments((current) => ({ ...current, [employeeId]: String(stage) }))
              }
              searchPlaceholder="Search sections"
            />
          ))}
          {!sectionMode && (previous.length > 0 || previousSubmissionId) && (
            <CustomSelect
              disabled={submitting}
              label="Resubmitting a previous batch?"
              value={previousSubmissionId}
              searchPlaceholder="Search previous batches"
              options={[
                { value: '', label: 'New batch' },
                ...previous.map((batch) => ({
                  value: batch.id,
                  label: `${batch.state} · ${batch.staffCount} staff · Batch ${batches.length - batches.indexOf(batch)}`,
                })),
              ]}
              onChange={(id) => setPreviousSubmissionId(String(id))}
            />
          )}
          {undecidedLeave.notice}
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
          disabled={Boolean(blocked) || incomplete || undecidedLeave.checking}
        >
          {send.selfFinalize ? 'Create batch for myself' : 'Confirm and send'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

export function DecisionDialog({
  confirmation,
  onResolved,
  warning,
  feedbackAlert,
  setFeedback,
  onClose,
}: ConfirmationProps & { confirmation: Decision; onResolved?: (batch: PayrollBatch) => void }) {
  const [reason, setReason] = useState('');
  const [returned, setReturned] = useState<string[]>([]);
  const combined = Boolean(confirmation.batch.cycleId);
  const targeted =
    confirmation.action === 'return' &&
    !confirmation.batch.isStale &&
    combined &&
    confirmation.staff.length > 1;
  const sections = new Map<string, string>();
  if (targeted && !confirmation.batch.stageId) {
    confirmation.staff.forEach(({ reviewSectionId, reviewSectionName }) => {
      if (reviewSectionId && reviewSectionName) sections.set(reviewSectionId, reviewSectionName);
    });
  }
  const showPay = confirmation.settings && confirmation.batch.salaryVisible;
  const [resolve, resolveState] = useResolvePayrollSubmissionMutation();
  const reasonsRequired = confirmation.action === 'withdraw' || confirmation.action === 'return';
  const trimmed = reason.trim();
  const undecidedLeave = useUndecidedLeave(
    confirmation.action === 'finalize' || confirmation.action === 'review'
      ? { source: 'submissions', id: confirmation.batch.id }
      : undefined
  );
  const requiresFunding = confirmation.action === 'finalize' && !confirmation.batch.isStale;
  const funding = usePayrollFunding(
    confirmation.period.academicYearId,
    confirmation.batch.netPay,
    requiresFunding
  );
  const blocked =
    Boolean(warning) ||
    (reasonsRequired && !trimmed) ||
    (targeted && !returned.length) ||
    undecidedLeave.checking ||
    (requiresFunding && !funding.canConfirm);
  const run = useApprovalCommand(setFeedback);
  const resolveBatch = () => {
    if (blocked || resolveState.isLoading) return;
    const employeeIds = targeted ? [...returned].sort() : undefined;
    const bankAccountId = requiresFunding ? funding.selectedId : undefined;
    run(JSON.stringify([trimmed, employeeIds, bankAccountId]), async (commandKey) => {
      const result = await resolve({
        id: confirmation.batch.id,
        action: confirmation.action,
        expectedVersion: confirmation.batch.version,
        commandKey,
        reason: trimmed || undefined,
        ...(employeeIds && { employeeIds }),
        ...(bankAccountId && { bankAccountId }),
      }).unwrap();
      onResolved?.(result);
      onClose();
      setFeedback(
        result.isStale || result.reasonCode === 'EvidenceChanged'
          ? {
              kind: 'warning',
              text: 'Payroll figures changed. The entire batch was returned to HR for fresh review.',
            }
          : {
              kind: 'success',
              text:
                confirmation.action === 'return'
                  ? 'Returned to HR for correction.'
                  : result.state === 'Finalized'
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
      disableBackdropClick={resolveState.isLoading}
      disableEscapeKeyDown={resolveState.isLoading}
      icon="warning"
      title={actionLabels[confirmation.action]}
      content={
        <Stack spacing={2}>
          <Typography>
            {confirmation.batch.staffCount} staff
            {showPay && ` · ${formatPayrollCurrency(confirmation.batch.netPay)} net pay`}
          </Typography>
          {confirmation.batch.isStale && confirmation.action !== 'withdraw' && (
            <Alert severity="warning">
              Payroll evidence changed. All {confirmation.batch.staffCount} staff in this batch will
              go back to HR for fresh review.
            </Alert>
          )}
          {confirmation.action === 'finalize' && (
            <Typography>
              Finalization issues payslips for everyone in this batch together.
            </Typography>
          )}
          {requiresFunding && (
            <PayrollFundingFields funding={funding} disabled={resolveState.isLoading} />
          )}
          {confirmation.action === 'review' && (
            <Typography>
              Confirm you checked attendance, leave and payable days for this section.
              {combined && ' The principal receives payroll after all required reviews.'}
            </Typography>
          )}
          {undecidedLeave.notice}
          {sections.size > 0 && (
            <CustomSelect
              label="Add section to return"
              searchPlaceholder="Search sections"
              disabled={resolveState.isLoading}
              value=""
              options={Array.from(sections, ([value, label]) => ({ value, label }))}
              onChange={(id) => {
                const members = confirmation.staff.filter((row) => row.reviewSectionId === id);
                setReturned((ids) =>
                  Array.from(new Set([...ids, ...members.map((row) => row.employeeId)]))
                );
              }}
            />
          )}
          {targeted && (
            <CustomSelect
              multiple
              required
              allowSelectAll
              disabled={resolveState.isLoading}
              label="Staff to return"
              value={returned}
              searchPlaceholder="Search by name or staff code"
              {...(returned.length > 3 && {
                renderValue: () => `${returned.length} staff selected`,
              })}
              options={confirmation.staff.map((row) => ({
                value: row.employeeId,
                label: `${row.employeeName} (${row.employeeIdentifier})`,
              }))}
              onChange={(ids) => setReturned(ids.map(String))}
              helperText={`Return ${returned.length} of ${confirmation.staff.length} staff. ${confirmation.batch.stageId ? 'The remaining staff will be marked reviewed.' : 'Only selected staff will need correction.'}`}
            />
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
            ? 'Confirm finalization'
            : actionLabels[confirmation.action]}
        </Button>
      }
    />
  );
}
