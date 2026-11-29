import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export function formatPayslipIssueDate(value: string | null | undefined, includeTime = false) {
  if (!value) return '-';

  const issuedAt = dayjs.utc(value);
  if (!issuedAt.isValid()) return '-';

  return issuedAt.tz('Asia/Kolkata').format(includeTime ? 'DD MMM YYYY HH:mm' : 'DD MMM YYYY');
}
