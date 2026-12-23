import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';

import { Alert } from '@mui/material';
import { useSelector } from 'react-redux';

export function CalendarYearRequired({ children }: { children: ReactNode }) {
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  if (!yearId) {
    return (
      <Alert severity="info" variant="outlined" role="status">
        Select an academic year to view the school calendar.
      </Alert>
    );
  }
  return children;
}
