'use client';

import type { RootState } from 'src/redux/store';
import type { FinalSettlementRecord } from 'src/redux/hr/staff-final-settlement-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import { Box, Card, Alert, Stack, Button, Divider, Typography } from '@mui/material';
import {
  FinalSettlementNotice,
  useGetStaffFinalSettlementQuery,
  useWithdrawStaffFinalSettlementMutation,
} from 'src/redux/hr/staff-final-settlement-api';

import { formatDays, StaffFinalSettlementForm } from './staff-final-settlement-form';

const formatMonth = (month: string) => dayjs(`${month}-01`).format('MMMM YYYY');

function SettlementAmounts({ record }: { record: FinalSettlementRecord }) {
  const recovered = record.notice === FinalSettlementNotice.DeductFromPay;
  const rows = [
    record.leaveAmount > 0 && {
      label: `Unused leave (${formatDays(record.leaveDays)})`,
      amount: record.leaveAmount,
    },
    record.noticeAmount > 0 && {
      label: `${recovered ? 'Notice not worked' : 'Notice pay'} (${formatDays(record.noticeDays)})`,
      amount: recovered ? -record.noticeAmount : record.noticeAmount,
    },
    ...record.lines.map((line) => ({
      label: line.name,
      amount: line.isEarning ? line.amount : -line.amount,
    })),
  ].filter((row) => !!row);
  return (
    <Stack spacing={0.5} sx={{ width: 1, maxWidth: 480 }}>
      {rows.map(({ label, amount }, index) => (
        <Stack key={`${index}-${label}`} direction="row" justifyContent="space-between" gap={2}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {label}
          </Typography>
          <Typography variant="body2" noWrap>
            {formatPayrollCurrency(amount)}
          </Typography>
        </Stack>
      ))}
      <Divider />
      <Stack direction="row" justifyContent="space-between" gap={2}>
        <Typography variant="subtitle2">
          {record.total < 0 ? 'Total to recover' : 'Total dues'}
        </Typography>
        <Typography variant="subtitle2" noWrap>
          {formatPayrollCurrency(record.total)}
        </Typography>
      </Stack>
    </Stack>
  );
}

type StaffFinalSettlementProps = { employeeId: string; employeeName: string };

/** Unused leave, notice and other dues that a leaver's last payroll pays or recovers. */
export function StaffFinalSettlement({ employeeId, employeeName }: StaffFinalSettlementProps) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(permissions, `${hrPermissions.payroll.runPayroll}.View`);
  const canEdit =
    canView && hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollAdjustments);
  const [formOpen, setFormOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const result = useGetStaffFinalSettlementQuery(employeeId, {
    skip: !canView,
    refetchOnMountOrArgChange: true,
  });
  const [withdraw, { isLoading: isWithdrawing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useWithdrawStaffFinalSettlementMutation,
  });

  if (!canView) return null;
  const data = result.currentData;
  if (!data)
    return result.isError ? (
      <Alert
        severity="warning"
        action={
          <Button color="inherit" size="small" onClick={() => result.refetch()}>
            Retry
          </Button>
        }
      >
        The final settlement could not be loaded.
      </Alert>
    ) : null;

  const { current, payroll, payMonth } = data;
  const blockers = payroll?.blockingIssues ?? [];
  const confirmWithdraw = async () => {
    if (!current) return;
    try {
      await withdraw({ employeeId, concurrencyStamp: current.concurrencyStamp }).unwrap();
      shikshaMitraToast.success({ message: 'Final settlement removed from payroll.' });
    } catch {
      // The shared mutation hook shows the failure.
    }
    setWithdrawing(false);
  };

  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5} alignItems="flex-start">
        <Typography variant="subtitle1" component="h3">
          Final settlement
        </Typography>
        {data.locked.map((record) => (
          <Box key={record.id} sx={{ width: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              Locked in the {formatMonth(record.payMonth)} payroll
            </Typography>
            <SettlementAmounts record={record} />
          </Box>
        ))}
        {current ? (
          <>
            <Typography variant="body2" color="text.secondary">
              Added to the {formatMonth(current.payMonth)} payroll
              {data.paidAfterExitMonth && ' because the exit month is already locked'}. You can
              change it until that payroll is locked.
            </Typography>
            <SettlementAmounts record={current} />
            {payroll && (
              <Typography variant="body2">
                Net pay for {formatMonth(current.payMonth)} with this settlement ·{' '}
                <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                  {formatPayrollCurrency(payroll.netPay)}
                </Box>
              </Typography>
            )}
            {blockers.length > 0 && (
              <Alert severity="warning" variant="outlined">
                Fix before locking this payroll ·{' '}
                {blockers.map((code) => PAYROLL_ISSUE_LABELS[code]?.label ?? code).join(', ')}
              </Alert>
            )}
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {payMonth
              ? `${data.locked.length ? 'Further dues' : 'Unused leave, notice and other dues'} can be added to the ${formatMonth(payMonth)} payroll.`
              : 'Payroll is locked for the next 12 months, so no further dues can be added.'}
          </Typography>
        )}
        {canEdit && payMonth && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="outlined" onClick={() => setFormOpen(true)}>
              {current
                ? 'Change settlement'
                : data.locked.length
                  ? 'Add further dues'
                  : 'Prepare settlement'}
            </Button>
            {current && (
              <Button
                size="small"
                variant="outlined"
                color="error"
                onClick={() => setWithdrawing(true)}
              >
                Remove
              </Button>
            )}
          </Stack>
        )}
      </Stack>
      {formOpen && payMonth && (
        <StaffFinalSettlementForm
          employeeId={employeeId}
          employeeName={employeeName}
          settlement={data}
          payMonthLabel={formatMonth(payMonth)}
          handleClose={() => setFormOpen(false)}
        />
      )}
      {withdrawing && current && (
        <ConfirmDialog
          open
          title="Remove final settlement?"
          icon="warning"
          onClose={() => setWithdrawing(false)}
          content={
            <Typography variant="body2">
              This takes {employeeName}’s settlement of {formatPayrollCurrency(current.total)} out
              of the {formatMonth(current.payMonth)} payroll.
            </Typography>
          }
          action={
            <LoadingButton
              size="small"
              variant="contained"
              color="error"
              loading={isWithdrawing}
              onClick={confirmWithdraw}
            >
              Remove
            </LoadingButton>
          }
        />
      )}
    </Card>
  );
}
