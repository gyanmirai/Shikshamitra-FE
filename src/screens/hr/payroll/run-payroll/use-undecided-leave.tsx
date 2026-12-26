import { fDate } from 'src/utils/format-time';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { usePayrollUndecidedLeaveQuery } from 'src/redux/runPayroll/payroll-approval-api';

type LeaveSource = { source: 'previews' | 'submissions'; id: string; employeeIds?: string[] };

const NAMED_REQUESTS = 3;

/** Checks for leave nobody has decided yet. Payroll can still continue. */
export function useUndecidedLeave(target?: LeaveSource) {
  const { currentData, isFetching, isError } = usePayrollUndecidedLeaveQuery(
    { source: target?.source ?? 'previews', id: target?.id ?? '' },
    { skip: !target?.id, refetchOnMountOrArgChange: true }
  );
  const checking = Boolean(target?.id) && isFetching;
  if (!target?.id || checking) return { checking, notice: null };
  if (isError) {
    return {
      checking,
      notice: (
        <HrNotice severity="warning">
          Undecided leave could not be checked. Review leave requests for this month first.
        </HrNotice>
      ),
    };
  }
  const selected = target.employeeIds && new Set(target.employeeIds);
  const requests = (currentData ?? []).filter(
    ({ employeeId }) => !selected || selected.has(employeeId)
  );
  if (!requests.length) return { checking, notice: null };
  const named = requests
    .slice(0, NAMED_REQUESTS)
    .map(({ employeeName, startDate, endDate }) => {
      const dates =
        startDate === endDate ? fDate(startDate) : `${fDate(startDate)} to ${fDate(endDate)}`;
      return `${employeeName} (${dates})`;
    })
    .join(', ');
  const more = requests.length - NAMED_REQUESTS;
  return {
    checking,
    notice: (
      <HrNotice severity="warning">
        {requests.length === 1
          ? '1 leave request is still undecided: '
          : `${requests.length} leave requests are still undecided: `}
        {named}
        {more > 0 && ` and ${more} more`}. Decide {requests.length === 1 ? 'it' : 'them'} first.
        Leave cannot be approved for this month after payroll is locked.
      </HrNotice>
    ),
  };
}
