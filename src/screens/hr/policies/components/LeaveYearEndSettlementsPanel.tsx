'use client';

import type { InputNumberValue } from 'src/utils/format-number';
import type { IColumn, TableExportRequest } from 'src/components/customizabaleTable/types';
import type { LeaveYearEndSettlementRun, LeaveYearEndSettlementItem } from 'src/redux/hr/leaveApi';

import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { formatHrAuditDateTime } from 'src/utils/hr-audit-format';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import {
  Chip,
  Alert,
  Stack,
  Button,
  Drawer,
  Divider,
  Checkbox,
  Typography,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';
import {
  useGetLeaveYearEndSettlementPageQuery,
  usePreviewLeaveYearEndSettlementMutation,
  useFinalizeLeaveYearEndSettlementMutation,
  useLazyGetLeaveYearEndSettlementExportQuery,
} from 'src/redux/hr/leaveApi';

import { DrawerHeader } from './HRPolicySharedUI';
import { getErrorMessage } from '../hr-policy-workspace-utils';

const TITLE = 'Year-End Settlements';
const TABLE_TITLE = 'Staff settlement details';
const PAGE_SIZE = 25;
const ISSUE_LABELS: Record<string, string> = {
  pending_leave: 'Pending leave',
  pending_leave_credit: 'Leave balance credit needs a decision',
  missing_target_academic_year: 'Set up the next academic year',
  missing_target_paid_rule: 'Set up a paid leave rule for the next year',
  payroll_locked: 'Payroll is locked',
  payroll_preview_required: 'Calculate payroll for the settlement month',
  payroll_basis_missing: 'Set up payroll basis days',
  payroll_gross_missing: 'Set up gross pay',
};

const statusColor = (status?: string) => {
  const value = status?.toLowerCase();
  if (value === 'finalized') return 'success';
  if (value === 'blocked') return 'warning';
  return 'info';
};

const formatDays = (value: InputNumberValue) =>
  fNumber(value ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const issueText = (item: LeaveYearEndSettlementItem) =>
  item.issueCodes.map((code) => ISSUE_LABELS[code] || 'Settlement requires review').join(', ') ||
  'Clear';

const columns: IColumn[] = [
  { id: 'employeeName', label: 'Staff', minWidth: 160, sticky: true },
  {
    id: 'issues',
    label: 'Blockers',
    isSort: false,
    render: (_value, row) => issueText(row as LeaveYearEndSettlementItem),
    minWidth: 140,
  },
  {
    id: 'amount',
    label: 'Payout',
    filterType: 'number',
    valueType: 'money',
    align: 'right',
    render: formatPayrollCurrency,
  },
  { id: 'payrollMonth', label: 'Payroll month', minWidth: 125 },
  ...[
    ['carriedDays', 'Carried'],
    ['encashedDays', 'Encashed'],
    ['forfeitedDays', 'Forfeited'],
    ['unusedDays', 'Unused'],
    ['accruedDays', 'Accrued'],
    ['carryInDays', 'Carry in'],
    ['approvedUsedDays', 'Used'],
    ['pendingDays', 'Pending'],
  ].map(([id, label]) => ({
    id,
    label,
    filterType: 'number' as const,
    valueType: 'number' as const,
    align: 'right' as const,
    render: formatDays,
  })),
  {
    id: 'status',
    label: 'Status',
    render: (value) => <Label color={statusColor(value)}>{value}</Label>,
  },
];

function SettlementSummary({ run }: { run: LeaveYearEndSettlementRun }) {
  return (
    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
      <Chip size="small" label={run.status} color={statusColor(run.status)} />
      <Chip size="small" label={`${run.totalItems} staff`} variant="outlined" />
      <Chip size="small" label={`${run.blockedItems} blocked`} variant="outlined" />
      <Chip size="small" label={`${formatDays(run.totalCarriedDays)} carried`} />
      <Chip size="small" label={`${formatDays(run.totalEncashedDays)} encashed`} />
      <Chip size="small" label={`${formatDays(run.totalForfeitedDays)} forfeited`} />
      <Chip
        size="small"
        label={`Encashment ${formatPayrollCurrency(run.totalEncashmentAmount)}`}
        variant="outlined"
      />
    </Stack>
  );
}

export function LeaveYearEndSettlementsPanel({
  academicYearId,
  academicYearName,
  canPreview,
  canPost,
}: {
  academicYearId: string;
  academicYearName?: string;
  canPreview: boolean;
  canPost: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [sort, setSort] = useState<{ column: string; direction: 'asc' | 'desc' }>();
  const query = { blockedOnly, sortBy: sort?.column, descending: sort?.direction === 'desc' };
  const [confirmedRun, setConfirmedRun] = useState<LeaveYearEndSettlementRun>();
  const [actionError, setActionError] = useState<string>();
  const [rejectedReviewToken, setRejectedReviewToken] = useState<string>();
  const detail = useGetLeaveYearEndSettlementPageQuery(
    { academicYearId, skipCount: page * PAGE_SIZE, maxResultCount: PAGE_SIZE, ...query },
    { skip: !open, refetchOnMountOrArgChange: true }
  );
  const [getExport] = useLazyGetLeaveYearEndSettlementExportQuery();
  const [previewSettlement, previewState] = usePreviewLeaveYearEndSettlementMutation();
  const [finalizeSettlement, finalizeState] = useFinalizeLeaveYearEndSettlementMutation();

  const currentRun = detail.currentData;
  const lastRun = detail.data?.academicYearId === academicYearId ? detail.data : undefined;
  const run = currentRun === undefined ? lastRun : currentRun;
  const finalized = run?.status.toLowerCase() === 'finalized';
  const busy = previewState.isLoading || finalizeState.isLoading;
  const refreshing = detail.isFetching;
  const scopeDenied = parseApiProblemDetail(detail.error).errorCode === 'HR:Leave:020045';
  const blocked = Boolean(run?.blockedItems);
  const rowCount = (blockedOnly ? run?.blockedItems : run?.totalItems) ?? 0;
  const canFinalize =
    canPost &&
    run?.status.toLowerCase() === 'draft' &&
    !run.awaitingYearEnd &&
    !run.includesOwnPayout &&
    !blocked &&
    !refreshing &&
    !detail.isError &&
    !previewState.isLoading &&
    Boolean(currentRun?.reviewToken && currentRun.reviewToken !== rejectedReviewToken) &&
    run.totalItems > 0;
  const confirmedCurrentReview = Boolean(
    confirmedRun?.reviewToken &&
    confirmedRun.id === currentRun?.id &&
    confirmedRun.reviewToken === currentRun.reviewToken
  );

  useEffect(() => {
    if (!currentRun) return;
    const count = blockedOnly ? currentRun.blockedItems : currentRun.totalItems;
    const lastPage = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1);
    if (page > lastPage) setPage(lastPage);
  }, [blockedOnly, currentRun, page]);

  const handleExport = async ({ signal, format, columns: exportColumns }: TableExportRequest) => {
    if (!run) return;
    signal?.throwIfAborted();
    const request = getExport({ id: run.id, ...query });
    const abort = () => request.abort();
    signal?.addEventListener('abort', abort, { once: true });
    try {
      const rows = await request.unwrap();
      await exportTable({
        format,
        columns: exportColumns,
        columnVisibility: Object.fromEntries(exportColumns.map((column) => [column.id, true])),
        tableTitle: TABLE_TITLE,
        rows,
        context: [academicYearName, blockedOnly ? 'Blocked staff only' : undefined].filter(
          (value): value is string => Boolean(value)
        ),
        beforeDownload: () => signal?.throwIfAborted(),
      });
    } finally {
      signal?.removeEventListener('abort', abort);
      request.unsubscribe();
    }
  };

  const close = () => {
    if (busy || confirmedRun) return;
    setOpen(false);
  };

  const handlePreview = async () => {
    setActionError(undefined);
    try {
      await previewSettlement({ academicYearId }).unwrap();
      setPage(0);
      setBlockedOnly(false);
      setRejectedReviewToken(undefined);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not refresh the settlement preview. Try again.')
      );
    }
  };

  const handleFinalize = async () => {
    if (!canFinalize || !confirmedRun?.reviewToken || !confirmedCurrentReview) return;
    setActionError(undefined);
    try {
      await finalizeSettlement({
        id: confirmedRun.id,
        reviewToken: confirmedRun.reviewToken,
      }).unwrap();
      setConfirmedRun(undefined);
    } catch (error) {
      setConfirmedRun(undefined);
      const problem = parseApiProblemDetail(error);
      if (problem.errorCode === 'HR:Leave:020044' || problem.errorCode === 'HR:Leave:020043') {
        setRejectedReviewToken(confirmedRun.reviewToken);
        setActionError(
          canPreview
            ? 'The settlement changed. Refresh the preview and review the updated results.'
            : 'The settlement changed. Ask a leave policy editor to refresh the preview, then reopen it and review the updated results.'
        );
      } else {
        setActionError(
          getErrorMessage(
            error,
            'Could not finalize the settlement. Review the preview and try again.'
          )
        );
      }
    }
  };

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<Iconify icon={GlobalIcons.calendar} />}
        onClick={() => {
          setPage(0);
          setBlockedOnly(false);
          setOpen(true);
        }}
      >
        Review year-end settlements
      </Button>

      <Drawer
        anchor="right"
        open={open}
        onClose={close}
        PaperProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': TITLE,
          sx: { width: { xs: '100%', sm: 'min(1180px, 92vw)' }, maxWidth: '100%' },
        }}
      >
        <DrawerHeader
          title={TITLE}
          subtitle={academicYearName}
          onClose={close}
          closeDisabled={busy}
        />
        <Divider />
        <Stack
          spacing={2}
          aria-busy={refreshing || busy}
          sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: { xs: 2, sm: 3 } }}
        >
          <Typography variant="body2" color="text.secondary">
            Review unused paid leave for this academic year. Depending on the leave policy, days can
            carry forward, be paid through payroll, or expire.
          </Typography>
          {actionError && <Alert severity="error">{actionError}</Alert>}
          {scopeDenied ? (
            <Alert severity="warning">Year-end settlements require school-wide HR access.</Alert>
          ) : detail.isError ? (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={() => detail.refetch()}>
                  Retry
                </Button>
              }
            >
              Could not load year-end settlement details.
            </Alert>
          ) : detail.isLoading || (refreshing && !run) ? (
            <Stack alignItems="center" sx={{ py: 3 }}>
              <CircularProgress size={24} aria-label="Loading settlement details" />
            </Stack>
          ) : !run ? (
            <Alert severity="info">
              {canPreview
                ? 'Create a preview to see which staff have unused paid leave to settle.'
                : 'No settlement preview is available for this academic year.'}
            </Alert>
          ) : (
            <>
              <SettlementSummary run={run} />
              {canPost && run.includesOwnPayout && (
                <Alert severity="warning">
                  This settlement includes your own payout. Ask another authorized operator to
                  review and finalize it.
                </Alert>
              )}
              {run.awaitingYearEnd && (
                <Typography variant="body2" color="text.secondary">
                  You can review this preview now. Reopen it after the academic year ends in the
                  school’s time zone to finalize the settlement.
                </Typography>
              )}
              {(run.finalizedAt || run.previewedAt) && (
                <Typography variant="caption" color="text.secondary">
                  {run.finalizedAt ? 'Finalized ' : 'Previewed '}
                  {formatHrAuditDateTime(run.finalizedAt || run.previewedAt)}
                </Typography>
              )}
              {blocked && (
                <Alert severity="warning">
                  Resolve the issues listed below, then refresh the preview before finalizing.
                </Alert>
              )}
              {(blocked || blockedOnly) && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={blockedOnly}
                      onChange={(_, checked) => {
                        setPage(0);
                        setBlockedOnly(checked);
                      }}
                    />
                  }
                  label="Show blocked staff only"
                />
              )}
              {run.totalItems > 0 ? (
                <CustomizableTable
                  tableId="hr-leave-year-end-items"
                  tableTitle={TABLE_TITLE}
                  variant="embedded"
                  showColumns
                  showExport
                  exportScope="all"
                  onExport={handleExport}
                  isSearch={false}
                  isFilter={false}
                  isPagination
                  serverSidePagination
                  serverSideSort
                  serverSideSortMode="single"
                  sorts={sort ? [sort] : []}
                  onServerSort={(_, nextSorts) => {
                    setPage(0);
                    setSort(nextSorts[0]);
                  }}
                  page={page}
                  rowsPerPage={PAGE_SIZE}
                  rowsPerPageOptions={[PAGE_SIZE]}
                  totalCount={rowCount}
                  noDataText={blockedOnly ? 'No blocked staff' : 'No eligible staff'}
                  onServerPagination={(nextPage) => setPage(nextPage - 1)}
                  paginationDisabled={refreshing}
                  isLoading={refreshing && currentRun === undefined}
                  isRefreshing={refreshing && Boolean(currentRun)}
                  data={currentRun?.items ?? []}
                  columns={columns}
                />
              ) : (
                <Alert severity="info">No eligible paid leave settlement items.</Alert>
              )}
            </>
          )}
        </Stack>
        {!scopeDenied && !finalized && (canPreview || canPost) && (
          <>
            <Divider />
            <Stack
              direction="row"
              justifyContent="flex-end"
              spacing={1}
              flexWrap="wrap"
              useFlexGap
              sx={{ px: { xs: 2, sm: 3 }, py: 1.75 }}
            >
              {canPreview && (
                <Button
                  size="small"
                  variant="outlined"
                  loading={previewState.isLoading}
                  disabled={busy || refreshing || detail.isError}
                  onClick={handlePreview}
                >
                  {run ? 'Refresh preview' : 'Create preview'}
                </Button>
              )}
              {canPost && (
                <Button
                  size="small"
                  variant="contained"
                  color="warning"
                  disabled={!canFinalize || busy}
                  onClick={() => setConfirmedRun(run ?? undefined)}
                >
                  Finalize settlement
                </Button>
              )}
            </Stack>
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmedRun)}
        onClose={() => setConfirmedRun(undefined)}
        title="Finalize settlement"
        icon="warning"
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              Finalize {formatDays(confirmedRun?.totalCarriedDays)} days carrying forward,{' '}
              {formatDays(confirmedRun?.totalEncashedDays)} days paid out, and{' '}
              {formatDays(confirmedRun?.totalForfeitedDays)} days expiring.
            </Typography>
            <Typography variant="body2">
              Payroll adjustment {formatPayrollCurrency(confirmedRun?.totalEncashmentAmount ?? 0)}.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Finalization is all-or-nothing. It locks paid leave for all staff in this settlement
              for the academic year. Review a fresh preview if the settlement changes.
            </Typography>
          </Stack>
        }
        action={
          <Button
            size="small"
            variant="contained"
            color="warning"
            loading={finalizeState.isLoading}
            disabled={!canFinalize || !confirmedCurrentReview}
            onClick={handleFinalize}
          >
            Finalize
          </Button>
        }
      />
    </>
  );
}
