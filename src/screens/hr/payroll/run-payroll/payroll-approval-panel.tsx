import type {
  PayrollMonth,
  ApprovalStaffRequest,
  PayrollApprovalSettings,
} from 'src/redux/runPayroll/payroll-approval-api';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import CustomSelect from 'src/components/custom-select';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { usePayrollReturnRosterQuery } from 'src/redux/runPayroll/payroll-approval-api';
import {
  Alert,
  Stack,
  Button,
  Typography,
  DialogActions,
  LinearProgress,
  TablePagination,
} from '@mui/material';

import { usePayrollApprovalPages } from './use-payroll-approval-pages';
import { PayrollReviewSheetButtons } from './payroll-review-sheet-buttons';
import { batchStatus, PayrollApprovalProgress } from './payroll-approval-progress';
import { HandoffDialog, type Feedback, DecisionDialog } from './payroll-approval-confirmations';
import {
  canHandoff,
  type Handoff,
  actionLabels,
  type Decision,
  type Selection,
  handoffWarning,
  decisionWarning,
} from './payroll-approval-guards';

const moneyColumn = (id: string, label: string, isSort = true) =>
  ({
    id,
    label,
    isSort,
    isFilter: false,
    align: 'right',
    filterType: 'number',
    render: formatPayrollCurrency,
  }) as const;

function BatchDetails({
  current: { submission, items },
  page,
  total,
  setStaff,
  canExport,
  canSubmit,
  refreshing,
  salaryVisible,
}: {
  current: NonNullable<ReturnType<typeof usePayrollApprovalPages>['current']>;
  page?: ApprovalStaffRequest;
  total?: number;
  setStaff: (request: ApprovalStaffRequest) => void;
  canExport: boolean;
  canSubmit: boolean;
  refreshing: boolean;
  salaryVisible: boolean;
}) {
  const returned = new Set(submission.returnedEmployeeIds);
  const paged = Boolean(page && submission.staffCount > 100);
  const { onServerPagination, onServerSearch, onServerSort, ...paging } =
    paged && page
      ? {
          isLoading: refreshing,
          totalCount: total ?? submission.staffCount,
          page: page.offset / page.size,
          rowsPerPage: page.size,
          defaultRowsPerPage: 25,
          rowsPerPageOptions: [10, 25, 50, 100],
          maxServerRowsPerPage: 100,
          onServerPagination: (number: number, size: number) =>
            setStaff({ ...page, size, offset: (number - 1) * size }),
          searchTerm: page.search,
          onServerSearch: (search: string) => {
            if (search !== page.search) setStaff({ ...page, search, offset: 0 });
          },
          serverSideSortMode: 'single' as const,
          sorts: page.sort
            ? [
                {
                  column: page.sort,
                  direction: page.descending ? ('desc' as const) : ('asc' as const),
                },
              ]
            : [],
          onServerSort: (_: string, [sort]: { column: string; direction: 'asc' | 'desc' }[]) => {
            const column = sort?.column;
            setStaff({
              ...page,
              offset: 0,
              descending: sort?.direction === 'desc',
              sort:
                column === 'staff' || column === 'payableDays' || column === 'netPay'
                  ? column
                  : undefined,
            });
          },
        }
      : { onServerPagination: undefined, onServerSearch: undefined, onServerSort: undefined };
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
      {paged && (
        <Alert severity="info">
          Review all {submission.staffCount} staff before deciding. Search and paging only change
          which rows are visible.
        </Alert>
      )}
      <CustomizableTable
        key={`${submission.id}:${submission.version}:${salaryVisible}`}
        tableId="payroll-approval-staff"
        isFilter={false}
        tableTitle="Staff in payroll approval batch"
        noDataText={
          page?.search ? 'No staff match this search.' : 'No staff in this approval batch.'
        }
        variant={submission.staffCount <= 3 ? 'compact' : 'embedded'}
        isPagination={Boolean(paged)}
        isSearch={Boolean(paged)}
        showToolbar={Boolean(paged)}
        serverSidePagination={Boolean(paged)}
        serverSideSort={Boolean(paged)}
        serverSideSearch={Boolean(paged)}
        onServerPagination={onServerPagination}
        onServerSort={onServerSort}
        onServerSearch={onServerSearch}
        {...paging}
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
            ? [{ id: 'section', isSort: !paged, label: 'Section', isFilter: false }]
            : []),
          ...(returned.size
            ? [{ id: 'decision', isSort: !paged, label: 'Decision', isFilter: false }]
            : []),
          ...(submission.stageId
            ? [
                { id: 'totalWorkingDays', isSort: !paged, label: 'Working days', isFilter: false },
                { id: 'presentDays', isSort: !paged, label: 'Present', isFilter: false },
                { id: 'halfWorkingDays', isSort: !paged, label: 'Half days', isFilter: false },
                { id: 'leave', isSort: !paged, label: 'Leave units', isFilter: false },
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
                moneyColumn('totalEarnings', 'Earnings', !paged),
                moneyColumn('totalDeduction', 'Deductions', !paged),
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
  const [confirmation, setConfirmation] = useState<Decision | null>(null);
  const [send, setSend] = useState<Handoff | null>(null);
  const [feedback, setFeedback] = useState<Feedback>();
  const {
    open,
    receipt,
    setReceipt,
    waitingForPage,
    setOpen,
    selectedId,
    batches,
    inbox,
    visibleBatches,
    showBatch,
    changePage,
    pageSize,
    detail,
    refreshing,
    summary,
    current,
    consistent,
    actions,
    request,
    setStaff,
    totalStaff,
    full,
    counts,
    pending,
    corrections,
    progress,
    missingSelection,
    readList,
  } = usePayrollApprovalPages(period, Boolean(send), settings);
  const needRoster = Boolean(
    confirmation &&
    confirmation.action === 'return' &&
    confirmation.batch.cycleId &&
    !confirmation.batch.isStale &&
    confirmation.batch.staffCount !== confirmation.staff.length
  );
  const roster = usePayrollReturnRosterQuery(
    {
      id: confirmation?.batch.id ?? '',
      version: confirmation?.batch.version ?? 0,
      staffCount: confirmation?.batch.staffCount ?? 0,
    },
    { skip: !needRoster, refetchOnFocus: true, refetchOnMountOrArgChange: true }
  );
  const verifiedStaff =
    needRoster && !roster.isFetching && !roster.isError ? roster.currentData : undefined;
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
  const total = counts?.totalCount ?? visibleBatches.length;
  const pendingSections =
    counts?.pendingSections ?? pending.filter((batch) => batch.stageId).length;
  const pendingApprovals =
    counts?.pendingApprovals ?? pending.filter((batch) => !batch.stageId).length;
  const pendingCount = pendingSections + pendingApprovals;
  const hasCorrections = counts?.hasCorrections ?? Boolean(corrections);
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
    showBatch(id);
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
            receipt={receipt}
            period={inbox && total > pageSize ? period : undefined}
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
            onClick={() => openBatch('')}
          >
            {batchLabel}
            {!waitingForPage && pendingCount ? ` (${pendingCount} pending)` : ''}
          </Button>
        )}
        {combined && total > 0 && !waitingForPage && (
          <Typography variant="caption" color="text.secondary" aria-live="polite">
            {pendingSections} awaiting section review · {pendingApprovals} awaiting principal
            approval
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
            {missingSelection ? (
              <Alert severity="warning">
                This payroll batch is no longer available. Close and reopen to choose another batch.
              </Alert>
            ) : total === 1 && summary ? (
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
                searchPlaceholder={
                  inbox && total > pageSize ? 'Search this page' : 'Search batches'
                }
                options={visibleBatches.map((batch, index) => ({
                  value: batch.id,
                  label: [
                    batch.stageName,
                    batchStatus(batch),
                    `${batch.staffCount} staff`,
                    settings && batch.salaryVisible && formatPayrollCurrency(batch.netPay),
                    `Batch ${total - (inbox?.offset ?? 0) - index}`,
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
            {inbox && total > pageSize && !missingSelection && (
              <TablePagination
                component="div"
                count={total}
                page={Math.floor(inbox.offset / pageSize)}
                rowsPerPage={pageSize}
                rowsPerPageOptions={[]}
                onPageChange={(_, index) => changePage(index)}
                labelDisplayedRows={({ from, to, count }) => `Batches ${from} to ${to} of ${count}`}
              />
            )}
            {settings &&
              summary?.cycleId &&
              (Boolean(inbox && total > pageSize) ||
                visibleBatches.some(
                  (batch) => batch.cycleId === summary.cycleId && batch.stageId
                )) && (
                <PayrollApprovalProgress
                  receipt={receipt}
                  period={inbox && total > pageSize ? period : undefined}
                  cycleId={summary.cycleId}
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
                page={full ? undefined : request}
                total={totalStaff}
                setStaff={setStaff}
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
            showBatch(id);
          }}
        />
      )}
      {confirmation && (
        <DecisionDialog
          onResolved={({ id, version, state, returnedEmployeeIds }) =>
            setReceipt({ id, version, state, returnedEmployeeIds })
          }
          confirmation={needRoster ? { ...confirmation, staff: verifiedStaff ?? [] } : confirmation}
          warning={
            needRoster && !verifiedStaff
              ? roster.isFetching
                ? 'Checking all staff in this batch.'
                : 'Could not verify the full staff list. Close and reopen the return.'
              : decisionWarning(
                  confirmation,
                  context,
                  refreshing,
                  consistent ? current?.submission : undefined,
                  summary
                )
          }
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
