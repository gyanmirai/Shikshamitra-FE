import type { StaffExitImpact } from 'src/redux/hr/staff-exit-api';

import dayjs from 'dayjs';
import { Alert, Stack, Button, AlertTitle, Typography } from '@mui/material';

const formatDate = (value: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '');

const formatMonth = (month: string) => dayjs(`${month}-01`).format('MMMM YYYY');

const leaveOutcome: Record<StaffExitImpact['leaves'][number]['action'], string> = {
  CANCEL: 'will be cancelled',
  SHORTEN: 'will end on the last working day',
  CREDIT_REVIEW: 'keeps the days payroll already used until a second person decides the credit',
  UNCHANGED: 'stays as it is because its balance is already settled. Review it separately',
};

type StaffExitImpactNoticeProps = {
  impact?: StaffExitImpact;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
};

/** Records after a last working day, shown before the exit or its correction is saved. */
export function StaffExitImpactNotice({
  impact,
  isFetching,
  isError,
  onRetry,
}: StaffExitImpactNoticeProps) {
  if (isError)
    return (
      <Alert
        severity="error"
        variant="outlined"
        action={
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        }
      >
        Unable to check records after the last working day.
      </Alert>
    );
  if (isFetching || !impact)
    return (
      <Typography role="status" variant="body2" color="text.secondary">
        Checking records after the last working day…
      </Typography>
    );

  const { attendanceAfterLastDayCount: attendance, leaves, paidMonths } = impact;
  const settlements = [impact.openSettlementMonth, ...impact.lockedSettlementMonths].filter(
    Boolean
  );
  if (!attendance && !leaves.length && !paidMonths.length && !settlements.length)
    return (
      <Alert severity="info" variant="outlined">
        No attendance, leave or locked pay was found after {formatDate(impact.lastDay)}.
      </Alert>
    );

  return (
    <Alert severity="warning" variant="outlined">
      <AlertTitle>Records after {formatDate(impact.lastDay)}</AlertTitle>
      <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2 }}>
        {attendance > 0 && (
          <li>
            {attendance} attendance {attendance === 1 ? 'day' : 'days'} from{' '}
            {formatDate(impact.firstAttendanceAfterLastDay)} to{' '}
            {formatDate(impact.lastAttendanceAfterLastDay)}. These stay as a record and are not
            paid.
          </li>
        )}
        {leaves.map((leave) => (
          <li key={`${leave.startDate}-${leave.endDate}`}>
            Leave from {formatDate(leave.startDate)} to {formatDate(leave.endDate)}{' '}
            {leaveOutcome[leave.action]}.
          </li>
        ))}
        {paidMonths.map((month) => (
          <li key={month.month}>
            {formatMonth(month.month)} pay is {month.isPaid ? 'marked paid' : 'locked'} up to{' '}
            {formatDate(month.paidUntil)}. Correct that payslip separately.
          </li>
        ))}
        {impact.openSettlementMonth && (
          <li>
            The final settlement in the {formatMonth(impact.openSettlementMonth)} payroll will be
            removed. Prepare it again afterwards.
          </li>
        )}
        {impact.lockedSettlementMonths.map((month) => (
          <li key={month}>
            The final settlement in the {formatMonth(month)} payroll is locked and stays. Settle any
            difference separately.
          </li>
        ))}
      </Stack>
    </Alert>
  );
}
