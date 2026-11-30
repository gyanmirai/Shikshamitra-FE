'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { LeaveYearEndSettlementRun, LeaveYearEndSettlementItem } from 'src/redux/hr/leaveApi';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { formatHrAuditDateTime } from 'src/utils/hr-audit-format';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  Chip,
  Alert,
  Stack,
  Button,
  Drawer,
  Divider,
  Typography,
  CircularProgress,
} from '@mui/material';
import {
  useGetLeaveYearEndSettlementsQuery,
  useGetLeaveYearEndSettlementByIdQuery,
  usePreviewLeaveYearEndSettlementMutation,
  useFinalizeLeaveYearEndSettlementMutation,
} from 'src/redux/hr/leaveApi';

import { DrawerHeader } from './HRPolicySharedUI';
import { getErrorMessage } from '../hr-policy-workspace-utils';

const TITLE = 'Year-End Settlements';
const ISSUE_LABELS: Record<string, string> = {
  pending_leave: 'Pending leave',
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

const formatDays = (value?: number | null) =>
  (value ?? 0)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1');

const issueText = (item: LeaveYearEndSettlementItem) =>
  item.issueCodes.map((code) => ISSUE_LABELS[code] || 'Settlement requires review').join(', ') ||
  'Clear';

const columns: IColumn[] = [
  { id: 'employeeName', label: 'Staff', minWidth: 160, sticky: true },
  {
    id: 'issues',
    label: 'Blockers',
    sortValue: (_value, row) => issueText(row as LeaveYearEndSettlementItem),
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
  const [selectedRunId, setSelectedRunId] = useState<string>();
  const [confirmedRun, setConfirmedRun] = useState<LeaveYearEndSettlementRun>();
  const [actionError, setActionError] = useState<string>();
  const [rejectedReviewToken, setRejectedReviewToken] = useState<string>();
  const list = useGetLeaveYearEndSettlementsQuery(
    { academicYearId },
    { skip: !open, refetchOnMountOrArgChange: true }
  );
  const runs = list.currentData;
  const selectedRun = runs?.find((run) => run.id === selectedRunId) ?? runs?.[0];
  const detail = useGetLeaveYearEndSettlementByIdQuery(selectedRun?.id ?? '', {
    skip: !open || !selectedRun || list.isError,
    refetchOnMountOrArgChange: true,
  });
  const [previewSettlement, previewState] = usePreviewLeaveYearEndSettlementMutation();
  const [finalizeSettlement, finalizeState] = useFinalizeLeaveYearEndSettlementMutation();

  const run = detail.currentData;
  const finalized = (run ?? selectedRun)?.status.toLowerCase() === 'finalized';
  const busy = previewState.isLoading || finalizeState.isLoading;
  const refreshing = list.isFetching || detail.isFetching;
  const scopeDenied =
    parseApiProblemDetail(list.error ?? detail.error).errorCode === 'HR:Leave:020045';
  const blocked = Boolean(run?.blockedItems);
  const canFinalize =
    canPost &&
    !finalized &&
    !blocked &&
    !refreshing &&
    !list.isError &&
    !detail.isError &&
    !previewState.isLoading &&
    Boolean(run?.reviewToken && run.reviewToken !== rejectedReviewToken) &&
    (run?.items ?? []).some(
      (item) => item.status.toLowerCase() === 'draft' && !item.issueCodes.length
    );

  const close = () => {
    if (busy || confirmedRun) return;
    setOpen(false);
  };

  const handlePreview = async () => {
    setActionError(undefined);
    try {
      const nextRun = await previewSettlement({ academicYearId }).unwrap();
      setSelectedRunId(nextRun.id);
      setRejectedReviewToken(undefined);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not refresh the settlement preview. Try again.')
      );
    }
  };

  const handleFinalize = async () => {
    if (!canFinalize || !confirmedRun?.reviewToken || confirmedRun !== run) return;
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
        onClick={() => setOpen(true)}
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
          ) : list.isError || detail.isError ? (
            <Alert
              severity="error"
              action={
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => (list.isError ? list.refetch() : detail.refetch())}
                >
                  Retry
                </Button>
              }
            >
              Could not load year-end settlement details.
            </Alert>
          ) : list.isLoading || (selectedRun && !run) ? (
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
              {runs && runs.length > 1 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {runs.map((entry) => (
                    <Button
                      key={entry.id}
                      size="small"
                      variant={entry.id === selectedRun?.id ? 'contained' : 'outlined'}
                      aria-pressed={entry.id === selectedRun?.id}
                      onClick={() => {
                        setSelectedRunId(entry.id);
                        setActionError(undefined);
                      }}
                      disabled={busy}
                    >
                      {entry.status} · {formatHrAuditDateTime(entry.previewedAt)}
                    </Button>
                  ))}
                </Stack>
              )}
              <SettlementSummary run={run} />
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
              {run.items?.length ? (
                <CustomizableTable
                  tableId="hr-leave-year-end-items"
                  tableTitle="Staff settlement details"
                  variant="embedded"
                  showColumns
                  showExport
                  exportScope="all"
                  isSearch={false}
                  isFilter={false}
                  isPagination
                  data={run.items}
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
                  disabled={busy || refreshing || list.isError}
                  onClick={handlePreview}
                >
                  {selectedRun ? 'Refresh preview' : 'Create preview'}
                </Button>
              )}
              {canPost && (
                <Button
                  size="small"
                  variant="contained"
                  color="warning"
                  disabled={!canFinalize || busy}
                  onClick={() => setConfirmedRun(run)}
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
              Finalization is all-or-nothing. If the settlement changes, review a fresh preview
              before posting.
            </Typography>
          </Stack>
        }
        action={
          <Button
            size="small"
            variant="contained"
            color="warning"
            loading={finalizeState.isLoading}
            disabled={!canFinalize || confirmedRun !== run}
            onClick={handleFinalize}
          >
            Finalize
          </Button>
        }
      />
    </>
  );
}
