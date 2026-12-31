import type { PayrollBatch, PayrollMonth } from 'src/redux/runPayroll/payroll-approval-api';

import { Label } from 'src/components/label';
import { Alert, Stack, Button, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { usePayrollApprovalStepsQuery } from 'src/redux/runPayroll/payroll-approval-api';

import { withDecision, type DecisionReceipt } from './payroll-approval-guards';

export function batchStatus(batch: PayrollBatch) {
  if (batch.state === 'Waiting')
    return batch.returnedEmployeeIds?.length ? 'Corrections needed' : 'Waiting for sections';
  if (batch.state === 'Pending') {
    if (batch.isStale) return 'Fresh review needed';
    if (batch.stageId) return 'Awaiting section review';
    return batch.cycleId ? 'Awaiting principal approval' : 'Pending finalization';
  }
  return batch.state;
}

export function PayrollApprovalProgress({
  batches,
  receipt,
  period,
  cycleId,
  loading = false,
  selectedId,
  onOpen,
}: {
  batches: PayrollBatch[];
  receipt?: DecisionReceipt;
  period?: PayrollMonth;
  cycleId?: string;
  loading?: boolean;
  selectedId: string;
  onOpen: (id: string) => void;
}) {
  const latest = usePayrollApprovalStepsQuery(
    { month: period?.month ?? '', academicYearId: period?.academicYearId ?? '', cycleId },
    { skip: !period, refetchOnFocus: true, refetchOnMountOrArgChange: true }
  );
  if (period && latest.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => latest.refetch()}>Retry</Button>}>
        Approval progress could not be loaded.
      </Alert>
    );
  const busy = loading || Boolean(period && latest.isFetching);
  // The inbox is newest first. A corrected submission supersedes the affected
  // section and parent only. Older decisions remain available in the batch picker.
  const current = new Map<string, PayrollBatch>();
  (period ? (latest.currentData ?? []) : batches).forEach((batch) => {
    const key = batch.cycleId ? `${batch.cycleId}:${batch.stageId ?? 'principal'}` : batch.id;
    if (!current.has(key)) current.set(key, withDecision(batch, receipt));
  });
  const steps = Array.from(current.values());
  const sections = steps.filter((batch) => batch.stageId);
  const pending = sections.filter((batch) => batch.state === 'Pending');
  const reviewed = sections.filter((batch) => batch.state === 'Reviewed');
  if (cycleId && period && !busy && !sections.length) return null;
  const rows = steps.map((batch) => ({
    id: batch.id,
    stage: batch.stageName || (batch.stageId ? 'Section review' : 'Principal approval'),
    staffCount: batch.staffCount,
    reviewer:
      batch.resolvedByName ||
      batch.reviewerRoleName ||
      (batch.stageId ? 'Section reviewer' : 'Final approver'),
    status: batchStatus(batch),
    color:
      batch.state === 'Returned' || batch.returnedEmployeeIds?.length
        ? 'error'
        : batch.state === 'Reviewed' || batch.state === 'Finalized'
          ? 'success'
          : batch.state === 'Withdrawn'
            ? 'default'
            : 'warning',
  }));
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">Approval Progress</Typography>
      {sections.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          {reviewed.length} of {sections.length} section{' '}
          {sections.length === 1 ? 'review' : 'reviews'} complete · {pending.length} pending
        </Typography>
      )}
      {!busy && selectedId && !steps.some((batch) => batch.id === selectedId) && (
        <Typography variant="body2" color="warning.main">
          You are viewing an earlier batch. Select a step to open the latest decision.
        </Typography>
      )}
      <CustomizableTable
        tableId="payroll-approval-progress"
        tableTitle="Payroll approval progress"
        variant={rows.length <= 3 ? 'compact' : 'embedded'}
        isLoading={busy}
        rowsPerPage={busy ? 3 : undefined}
        noDataText="No approval steps match your search or filters."
        isSearch={rows.length > 10}
        isPagination={rows.length > 10}
        isShowedDense={false}
        showColumns={false}
        showExport={false}
        showFullScreen={false}
        data={rows}
        columns={[
          {
            id: 'stage',
            label: 'Step',
            rowHeader: true,
            filterType: 'string',
            render: (stage, row) => (
              <Button
                size="small"
                aria-pressed={selectedId === row.id}
                variant={selectedId === row.id ? 'soft' : 'text'}
                onClick={() => onOpen(String(row.id))}
              >
                {stage}
              </Button>
            ),
          },
          { id: 'staffCount', label: 'Staff', filterType: 'number', filterStep: 1 },
          { id: 'reviewer', label: 'Reviewer', filterType: 'string' },
          {
            id: 'status',
            label: 'Status',
            filterType: 'enum',
            enumOptions: Array.from(new Set(rows.map((row) => row.status)), (value) => ({
              value,
              label: value,
            })),
            render: (status, row) => <Label color={row.color}>{status}</Label>,
          },
        ]}
      />
    </Stack>
  );
}
