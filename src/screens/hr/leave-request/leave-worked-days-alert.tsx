import { Alert } from '@mui/material';
import { formatDateOnly } from 'src/utils/date-only';

export function LeaveWorkedDaysAlert({ dates, action }: { dates: string[]; action: string }) {
  if (!dates.length) return null;
  const single = dates.length === 1;
  return (
    <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
      Attendance already shows work on {dates.map((date) => formatDateOnly(date)).join(', ')}. This
      unpaid leave would remove the pay for {single ? 'that day' : 'those days'}. Check the attendance
      first, or select {action} to continue.
    </Alert>
  );
}
