import type {
  PayrollMonth,
  PayrollBatch,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { useLinkedRecord } from 'src/screens/hr/hooks/use-linked-record';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Alert, Stack, Button, Typography, DialogActions, LinearProgress } from '@mui/material';
import {
  usePayrollSubmissionQuery,
  usePayrollSubmissionsQuery,
  usePayrollSubmissionSummaryQuery,
} from 'src/redux/runPayroll/payroll-approval-api';

import { PayrollReviewSheetButtons } from './payroll-review-sheet-buttons';
import { batchStatus, PayrollApprovalProgress } from './payroll-approval-progress';
import { HandoffDialog, type Feedback, DecisionDialog } from './payroll-approval-confirmations';
import {
  canDecide,
  canHandoff,
  type Handoff,
  actionLabels,
  matchesBatch,
  type Decision,
  type Selection,
  handoffWarning,
  decisionWarning,
} from './payroll-approval-guards';

function useBatchDetails(
  selectedId: string,
  open: boolean,
  visibleBatches: PayrollBatch[],
  listRefreshing: boolean,
  settings?: PayrollApprovalSettings
) {
  const detail = usePayrollSubmissionQuery(selectedId, {
    skip: !selectedId || !open,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const refreshing = listRefreshing || detail.isFetching;
  const summary = visibleBatches.find((batch) => batch.id === selectedId);
  const current = !detail.isError && summary ? detail.currentData : undefined;
  const consistent = current && matchesBatch(current.submission, summary);
  const actionsAllowed = consistent && !refreshing;
  const actions =
    actionsAllowed && summary
      ? current.submission.allowedActions.filter(
          (action) =>
            canDecide(summary, action, settings) && canDecide(current.submission, action, settings)
        )
      : [];

  return { detail, refreshing, summary, current, consistent, actions };
}

const moneyColumn = (id: string, label: string) =>
  ({
    id,
    label,
    isFilter: false,
    align: 'right',
    filterType: 'number',
    render: formatPayrollCurrency,
  }) as const;

function BatchDetails({
  current: { submission, items },
  canExport,
  canSubmit,
  refreshing,
  salaryVisible,
}: {
  current: NonNullable<ReturnType<typeof useBatchDetails>['current']>;
  canExport: boolean;
  canSubmit: boolean;
  refreshing: boolean;
  salaryVisible: boolean;
}) {
  const returned = new Set(submission.returnedEmployeeIds);
  return (
    <>
      {submission.isStale && (
        <Alert severity="warning">
          Payroll evidence changed. Return the whole batch for fresh review.
        </Alert>
      )}
      {submission.stageName && (
        <Typography variant="subtitle2">
          {submission.stageName}
          {submission.reviewerRoleName && ` · ${submission.reviewerRoleName}`}
        </Typography>
      )}
      <Typography variant="subtitle2">
        {submission.staffCount} staff
        {salaryVisible && ` · ${formatPayrollCurrency(submission.netPay)} net pay`}
      </Typography>
      {submission.state === 'Waiting' && (
        <Alert severity={returned.size ? 'warning' : 'info'}>
          {!returned.size
            ? 'Payroll goes to the principal automatically after all required reviews.'
            : canSubmit && submission.allowedActions.includes('withdraw')
              ? `Correct and resubmit the ${returned.size} flagged staff from the register. Send corrections for this batch separately.`
              : `Waiting for HR to correct and resubmit ${returned.size} flagged staff.`}
        </Alert>
      )}
      {submission.resolvedByName && (
        <Typography variant="body2" color="text.secondary">
          Decision recorded by {submission.resolvedByName}
          {submission.resolvedAt && ` · ${fDateTime(submission.resolvedAt)}`}
        </Typography>
      )}
      {submission.resolutionReason && (
        <Alert severity={submission.state === 'Returned' ? 'warning' : 'info'}>
          {submission.resolutionReason}
        </Alert>
      )}
      <CustomizableTable
        key={`${submission.id}:${submission.version}:${salaryVisible}`}
        tableId="payroll-approval-staff"
        isFilter={false}
        tableTitle="Staff in payroll approval batch"
        noDataText="No staff in this approval batch."
        variant={items.length <= 3 ? 'compact' : 'embedded'}
        isPagination={false}
        isSearch={false}
        showToolbar={false}
        tableContainerProps={{ sx: { maxHeight: 'min(50dvh, 560px)' } }}
        isShowedDense={false}
        showColumns={false}
        showExport={false}
        showFullScreen={false}
        data={items.map((row) => ({
          id: row.employeeId,
          staff: `${row.employeeName} (${row.employeeIdentifier})`,
          section: row.reviewSectionName,
          payableDays: row.payableDays,
          presentDays: row.presentDays,
          halfWorkingDays: row.halfWorkingDays,
          totalWorkingDays: row.totalWorkingDays,
          leave: leaveUnits(row.leaveUnitsByTypeJson),
          decision: returned.has(row.employeeId) ? 'Returned' : '',
          ...(salaryVisible && {
            totalEarnings: row.totalEarnings,
            totalDeduction: row.totalDeduction,
            netPay: row.netPay,
          }),
        }))}
        columns={[
          { id: 'staff', isFilter: false, label: 'Staff', rowHeader: true },
          ...(items.some((row) => row.reviewSectionName)
            ? [{ id: 'section', label: 'Section', isFilter: false }]
            : []),
          ...(returned.size ? [{ id: 'decision', label: 'Decision', isFilter: false }] : []),
          ...(submission.stageId
            ? [
                { id: 'totalWorkingDays', label: 'Working days', isFilter: false },
                { id: 'presentDays', label: 'Present', isFilter: false },
                { id: 'halfWorkingDays', label: 'Half days', isFilter: false },
                { id: 'leave', label: 'Leave units', isFilter: false },
              ]
            : []),
          {
            id: 'payableDays',
            isFilter: false,
            label: 'Payable days',
            align: 'right',
            filterType: 'number',
          },
          ...(salaryVisible
            ? [
                moneyColumn('totalEarnings', 'Earnings'),
                moneyColumn('totalDeduction', 'Deductions'),
                moneyColumn('netPay', 'Net pay'),
              ]
            : []),
        ]}
      />
      {salaryVisible && canExport && submission.state === 'Pending' && !submission.isStale && (
        <PayrollReviewSheetButtons
          key={submission.id}
          disabled={refreshing}
          selection={{ submissionId: submission.id, version: submission.version }}
        />
      )}
    </>
  );
}

function leaveUnits(raw?: string | null) {
  if (!raw) return 'Unavailable';
  try {
    const units = JSON.parse(raw);
    if (!units || typeof units !== 'object' || Array.isArray(units)) return 'Unavailable';
    const values = Object.values(units);
    if (
      !values.every((value): value is number => typeof value === 'number' && Number.isFinite(value))
    )
      return 'Unavailable';
    return values.reduce((sum, value) => sum + value, 0);
  } catch {
    return 'Unavailable';
  }
}

export function PayrollApprovalPanel({
  period,
  settings,
  canSubmit,
  canSelfFinalize,
  canExport,
  selection,
  onSubmitted,
  approvalSettingsHref,
}: {
  period: PayrollMonth;
  settings?: PayrollApprovalSettings;
  canSubmit: boolean;
  canSelfFinalize: boolean;
  canExport: boolean;
  approvalSettingsHref?: string;
  selection: Selection | null;
  onSubmitted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [confirmation, setConfirmation] = useState<Decision | null>(null);
  const [send, setSend] = useState<Handoff | null>(null);
  const [feedback, setFeedback] = useState<Feedback>();
  const [linkedId, clearLinked] = useLinkedRecord('submission');
  const needsBatches = !settings || Boolean(linkedId || open || send);
  const progress = usePayrollSubmissionSummaryQuery(period, {
    skip: needsBatches,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  // During rollout an older API can lack the summary route. Never retry a denial as a list.
  const { error } = progress;
  const missingSummary =
    error &&
    'status' in error &&
    (error.status === 404 || (error.status === 'PARSING_ERROR' && error.originalStatus === 404));
  const readList = needsBatches || missingSummary;
  const batches = usePayrollSubmissionsQuery(period, {
    skip: !readList,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const combined = settings?.mode === 'Combined';
  const sectionMode = !settings || settings.mode === 'SectionReview';
  const manualMode = settings?.mode === 'Legacy';
  const [batchLabel, dialogTitle] = combined
    ? ['Approval progress', 'Payroll Approval Progress']
    : sectionMode
      ? ['Section review batches', 'Section Review Batches']
      : manualMode
        ? ['Payroll batches', 'Payroll Batches']
        : ['Approval batches', 'Payroll Approval Batches'];
  const available = readList && !batches.isError ? (batches.currentData ?? []) : [];
  const visibleBatches = settings ? available : available.filter((batch) => batch.stageId);
  const linkedExists = visibleBatches.some((batch) => batch.id === linkedId);
  const linkReady = Boolean(linkedId) && batches.isSuccess && !batches.isFetching;
  useEffect(() => {
    if (!linkReady) return;
    if (linkedExists) {
      setSelectedId(linkedId);
      setOpen(true);
    } else shikshaMitraToast.info({ message: 'This payroll batch is no longer available.' });
    clearLinked();
  }, [linkReady, linkedExists, linkedId, clearLinked]);
  const pending = visibleBatches.filter((batch) => batch.state === 'Pending');
  const corrections = visibleBatches.find(
    (batch) => batch.state === 'Waiting' && batch.returnedEmployeeIds?.length
  );
  const counts = !readList && !progress.isError ? progress.currentData : undefined;
  const total = counts?.totalCount ?? visibleBatches.length;
  const pendingSections = counts?.pendingSections ?? pending.filter((batch) => batch.stageId).length;
  const pendingApprovals =
    counts?.pendingApprovals ?? pending.filter((batch) => !batch.stageId).length;
  const pendingCount = pendingSections + pendingApprovals;
  const hasCorrections = counts?.hasCorrections ?? Boolean(corrections);
  const defaultBatchId =
    pending.find((batch) => batch.allowedActions.length)?.id ??
    corrections?.id ??
    pending[0]?.id ??
    visibleBatches[0]?.id ??
    '';
  useEffect(() => {
    if (open && !selectedId && !linkedId && !batches.isFetching && defaultBatchId)
      setSelectedId(defaultBatchId);
  }, [open, selectedId, linkedId, batches.isFetching, defaultBatchId]);

  const { detail, refreshing, summary, current, consistent, actions } = useBatchDetails(
    selectedId,
    open,
    visibleBatches,
    batches.isFetching,
    settings
  );
  const context = { period, settings, canSubmit, canSelfFinalize };
  const beginSend = (selfFinalize: boolean) => {
    if (!settings || !selection || !canHandoff(settings, context, selfFinalize)) return;
    setFeedback(undefined);
    setSend({ period, settings, selection, selfFinalize });
  };
  const paused = settings?.mode === 'Paused' || settings?.paused;
  const needsApprover = (combined || settings?.mode === 'Active') && !settings?.approverId;
  const openBatch = (id: string) => {
    setFeedback(undefined);
    setSelectedId(id);
    setOpen(true);
  };
  const workflowLink = approvalSettingsHref ? (
    <Button component={RouterLink} size="small" color="inherit" href={approvalSettingsHref}>
      Open approval settings
    </Button>
  ) : undefined;
  const contactAdmin = approvalSettingsHref ? '' : ' Contact your payroll administrator.';
  const feedbackAlert = feedback && (
    <Alert severity={feedback.kind} action={feedback.workflowIssue ? workflowLink : undefined}>
      {feedback.text}
      {feedback.workflowIssue ? contactAdmin : ''}
    </Alert>
  );

  const loadingError = readList ? batches.isError : progress.isError;
  if (manualMode && !total && !open && !loadingError) return null;

  return (
    <Stack spacing={1}>
      {!settings &&
        !batches.isError &&
        (batches.isFetching || visibleBatches.length ? (
          <PayrollApprovalProgress
            loading={batches.isFetching}
            batches={batches.isFetching ? [] : visibleBatches}
            selectedId={batches.isFetching ? '' : selectedId}
            onOpen={openBatch}
          />
        ) : (
          <Typography>No section reviews assigned to you for this month.</Typography>
        ))}
      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center">
        {settings && (
          <Button
            size="small"
            variant={!canSubmit && pendingCount ? 'contained' : 'text'}
            onClick={() => openBatch(defaultBatchId)}
          >
            {batchLabel}
            {pendingCount ? ` (${pendingCount} pending)` : ''}
          </Button>
        )}
        {combined && total > 0 && (
          <Typography variant="caption" color="text.secondary" aria-live="polite">
            {pendingSections} awaiting section review ·{' '}
            {pendingApprovals} awaiting principal approval
            {hasCorrections && ' · Corrections needed'}
          </Typography>
        )}
        {selection && canHandoff(settings, context, false) && (
          <Button variant="contained" size="small" onClick={() => beginSend(false)}>
            {sectionMode || combined ? 'Send for section review' : 'Send for approval'}
          </Button>
        )}
        {selection && canHandoff(settings, context, true) && (
          <Button variant="outlined" size="small" onClick={() => beginSend(true)}>
            Prepare to finalize myself
          </Button>
        )}
        {!manualMode && canExport && selection && (
          <PayrollReviewSheetButtons
            selection={{
              ...period,
              previewRunId: selection.previewRunId,
              employeeIds: selection.employeeIds,
            }}
          />
        )}
      </Stack>
      {(paused || needsApprover) && (
        <Alert severity="warning" action={workflowLink}>
          {paused
            ? 'Payroll approval is paused. New submissions and finalization are unavailable. Pending batches can still be returned or withdrawn.'
            : 'Payroll has no designated approver. Assign an approver before sending reviewed staff.'}
          {contactAdmin}
        </Alert>
      )}
      {loadingError && !open && (
        <Alert severity="error">
          Payroll batches could not be loaded.{' '}
          <Button onClick={() => (readList ? batches.refetch() : progress.refetch())}>Retry</Button>
        </Alert>
      )}

      <CustomDialog
        open={open && !confirmation}
        handleClose={() => {
          setOpen(false);
          setFeedback(undefined);
        }}
        maxWidth="md"
        title={dialogTitle}
        hasForm={false}
        guardUnsavedChanges={false}
      >
        <DialogScrollContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {refreshing && <LinearProgress aria-label="Loading payroll batches" />}
            {!confirmation && feedbackAlert}
            {batches.isError && (
              <Alert severity="error">
                Approval batches could not be loaded.{' '}
                <Button onClick={() => batches.refetch()}>Retry</Button>
              </Alert>
            )}
            {visibleBatches.length === 1 && summary ? (
              <Label
                sx={{ alignSelf: 'flex-start' }}
                color={
                  summary.state === 'Reviewed' || summary.state === 'Finalized'
                    ? 'success'
                    : summary.state === 'Returned'
                      ? 'error'
                      : 'info'
                }
              >
                {batchStatus(summary)}
              </Label>
            ) : visibleBatches.length ? (
              <CustomSelect
                label="Batch"
                searchPlaceholder="Search batches"
                options={visibleBatches.map((batch, index) => ({
                  value: batch.id,
                  label: [
                    batch.stageName,
                    batchStatus(batch),
                    `${batch.staffCount} staff`,
                    settings && batch.salaryVisible && formatPayrollCurrency(batch.netPay),
                    `Batch ${visibleBatches.length - index}`,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                }))}
                value={summary?.id ?? ''}
                onChange={(id) => openBatch(String(id))}
              />
            ) : (
              !batches.isFetching &&
              !batches.isError && <Typography>No payroll batches for this month.</Typography>
            )}
            {settings &&
              summary?.cycleId &&
              visibleBatches.some(
                (batch) => batch.cycleId === summary.cycleId && batch.stageId
              ) && (
                <PayrollApprovalProgress
                  key={summary.cycleId}
                  batches={visibleBatches.filter((batch) => batch.cycleId === summary.cycleId)}
                  selectedId={selectedId}
                  onOpen={openBatch}
                />
              )}
            {detail.isError && (
              <Alert severity="error">
                Batch details could not be loaded.{' '}
                <Button onClick={() => detail.refetch()}>Retry</Button>
              </Alert>
            )}
            {!refreshing && current && !consistent && (
              <Alert
                severity="warning"
                action={
                  <Button
                    onClick={() => {
                      batches.refetch();
                      detail.refetch();
                    }}
                  >
                    Refresh
                  </Button>
                }
              >
                Batch changed. Refresh to review the latest figures.
              </Alert>
            )}
            {current && consistent && (
              <BatchDetails
                current={current}
                canExport={canExport}
                canSubmit={canSubmit}
                refreshing={refreshing}
                salaryVisible={Boolean(settings && current.submission.salaryVisible)}
              />
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          <Button
            startIcon={<Iconify icon="mdi:close" />}
            onClick={() => {
              setOpen(false);
              setFeedback(undefined);
            }}
          >
            Close
          </Button>
          {current &&
            actions.map((action) => (
              <Button
                key={action}
                variant={action === 'finalize' || action === 'review' ? 'contained' : 'text'}
                onClick={() => {
                  setFeedback(undefined);
                  setConfirmation({
                    period,
                    settings,
                    action,
                    batch: current.submission,
                    staff: current.items,
                  });
                }}
              >
                {action === 'finalize' && current.submission.cycleId
                  ? 'Approve and finalize'
                  : actionLabels[action]}
              </Button>
            ))}
        </DialogActions>
      </CustomDialog>

      {send && (
        <HandoffDialog
          send={send}
          batches={visibleBatches}
          refreshing={batches.isFetching}
          warning={
            combined && batches.isError
              ? 'Approval batches could not be checked. Close and retry loading them before sending.'
              : handoffWarning(send, context, selection)
          }
          feedbackAlert={feedbackAlert}
          setFeedback={setFeedback}
          onClose={() => setSend(null)}
          onSent={(id) => {
            setSend(null);
            onSubmitted?.();
            setSelectedId(id);
            setOpen(true);
          }}
        />
      )}
      {confirmation && (
        <DecisionDialog
          confirmation={confirmation}
          warning={decisionWarning(confirmation, context, refreshing, current?.submission, summary)}
          feedbackAlert={feedbackAlert}
          setFeedback={setFeedback}
          onClose={() => {
            setConfirmation(null);
            setFeedback(undefined);
          }}
        />
      )}
    </Stack>
  );
}
