import { Alert, Button } from '@mui/material';

export function CalendarLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      Could not load the full calendar. Try again.
    </Alert>
  );
}
