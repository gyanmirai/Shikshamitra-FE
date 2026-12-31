import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';

import { Alert } from '@mui/material';
import { useSelector } from 'react-redux';

export function CalendarYearRequired({
  children,
  showWhileResolving = false,
}: {
  children: ReactNode;
  showWhileResolving?: boolean;
}) {
  const { currentYear, academicYearReady } = useSelector((state: RootState) => state.globalState);
  if (!currentYear?.id && (!showWhileResolving || academicYearReady)) {
    return (
      <Alert severity="info" variant="outlined" role="status">
        Select an academic year to view the school calendar.
      </Alert>
    );
  }
  return children;
}
