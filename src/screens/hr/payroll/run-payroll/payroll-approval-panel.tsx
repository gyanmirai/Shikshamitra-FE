import type {
  PayrollMonth,
  PayrollBatch,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { useLinkedRecord } from 'src/screens/hr/hooks/use-linked-record';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  usePayrollSubmissionQuery,
  usePayrollSubmissionsQuery,
} from 'src/redux/runPayroll/payroll-approval-api';
import {
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
  LinearProgress,
} from '@mui/material';

import { PayrollReviewSheetButtons } from './payroll-review-sheet-buttons';
import { HandoffDialog, type Feedback, DecisionDialog } from './payroll-approval-confirmations';
import {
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
  listRefreshing: boolean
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
    actionsAllowed && summary?.state === 'Pending'
      ? current.submission.allowedActions.filter((action) =>
          summary.allowedActions.includes(action)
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
  refreshing,
}: {
  current: NonNullable<ReturnType<typeof useBatchDetails>['current']>;
  canExport: boolean;
  refreshing: boolean;
}) {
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
        {submission.staffCount} staff · {formatPayrollCurrency(submission.netPay)} net pay
      </Typography>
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
        key={`${submission.id}:${submission.version}`}
        tableId="payroll-approval-staff"
        isFilter={false}
        tableTitle="Staff in payroll approval batch"
        noDataText="No staff in this approval batch."
        variant="embedded"
        isPagination={false}
        isSearch={false}
        isShowedDense={false}
        showColumns={false}
        showExport={false}
        showFullScreen={false}
        data={items.map((row) => ({
          ...row,
          id: row.employeeId,
          staff: `${row.employeeName} (${row.employeeIdentifier})`,
        }))}
        columns={[
          { id: 'staff', isFilter: false, label: 'Staff', rowHeader: true },
          {
            id: 'payableDays',
            isFilter: false,
            label: 'Payable days',
            align: 'right',
            filterType: 'number',
          },
          moneyColumn('totalEarnings', 'Earnings'),
          moneyColumn('totalDeduction', 'Deductions'),
          moneyColumn('netPay', 'Net pay'),
        ]}
      />
      {canExport && submission.state === 'Pending' && !submission.isStale && (
        <PayrollReviewSheetButtons
          key={submission.id}
          disabled={refreshing}
          selection={{ submissionId: submission.id, version: submission.version }}
        />
      )}
    </>
  );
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
  settings: PayrollApprovalSettings;
  canSubmit: boolean;
  canSelfFinalize: boolean;
  canExport: boolean;
  approvalSettingsHref?: string;
  selection: Selection | null;
  onSubmitted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [confirmation, setConfirmation] = useState<Decision | null>(null);
  const [send, setSend] = useState<Handoff | null>(null);
  const [feedback, setFeedback] = useState<Feedback>();
  const batches = usePayrollSubmissionsQuery(period, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const sectionMode = settings.mode === 'SectionReview';
  const manualMode = settings.mode === 'Legacy';
  const [batchLabel, dialogTitle] = sectionMode
    ? ['Section review batches', 'Section Review Batches']
    : manualMode
      ? ['Payroll batches', 'Payroll Batches']
      : ['Approval batches', 'Payroll Approval Batches'];
  const visibleBatches = batches.isError ? [] : (batches.currentData ?? []);
  const [linkedId, clearLinked] = useLinkedRecord('submission');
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
  const { detail, refreshing, summary, current, consistent, actions } = useBatchDetails(
    selectedId,
    open,
    visibleBatches,
    batches.isFetching
  );
  const context = { period, settings, canSubmit, canSelfFinalize };
  const beginSend = (selfFinalize: boolean) => {
    if (!selection || !canHandoff(settings, context, selfFinalize)) return;
    setFeedback(undefined);
    setSend({ period, settings, selection, selfFinalize });
  };
  const paused = settings.mode === 'Paused';
  const needsApprover = settings.mode === 'Active' && !settings.approverId;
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

  if (manualMode && !visibleBatches.length) return null;

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center">
        <Button
          size="small"
          variant={!canSubmit && pending.length ? 'contained' : 'text'}
          onClick={() => {
            setFeedback(undefined);
            setSelectedId((id) =>
              visibleBatches.some((batch) => batch.id === id)
                ? id
                : pending[0]?.id || visibleBatches[0]?.id || ''
            );
            setOpen(true);
          }}
        >
          {batchLabel}
          {pending.length ? ` (${pending.length} pending)` : ''}
        </Button>
        {selection && canHandoff(settings, context, false) && (
          <Button variant="contained" size="small" onClick={() => beginSend(false)}>
            {sectionMode ? 'Send for section review' : 'Send for approval'}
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
      {batches.isError && (
        <Alert severity="error">
          Payroll batches could not be loaded.{' '}
          <Button onClick={() => batches.refetch()}>Retry</Button>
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
              <Alert severity="error">Approval batches could not be loaded.</Alert>
            )}
            {visibleBatches.length ? (
              <TextField
                select
                label="Batch"
                value={summary?.id ?? ''}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {visibleBatches.map((batch) => (
                  <MenuItem key={batch.id} value={batch.id}>
                    {batch.stageName && `${batch.stageName} · `}
                    {batch.state === 'Pending'
                      ? batch.stageId
                        ? 'Awaiting section review'
                        : 'Pending finalization'
                      : batch.state}
                    {' · '}
                    {batch.staffCount} staff{' · '}
                    {formatPayrollCurrency(batch.netPay)}
                    {!batch.stageId && ` · ${batch.id.slice(0, 8)}`}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              !batches.isFetching &&
              !batches.isError && <Typography>No payroll batches for this month.</Typography>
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
              <BatchDetails current={current} canExport={canExport} refreshing={refreshing} />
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
                  setConfirmation({ period, settings, action, batch: current.submission });
                }}
              >
                {action === 'finalize' && current.submission.isStale
                  ? 'Return changed batch'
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
          warning={handoffWarning(send, context, selection)}
          feedbackAlert={feedbackAlert}
          setFeedback={setFeedback}
          onClose={() => setSend(null)}
          onSent={(id) => {
            setSend(null);
            onSubmitted();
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
