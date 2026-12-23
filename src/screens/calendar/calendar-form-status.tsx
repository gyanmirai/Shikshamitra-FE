import { Alert, Button, Skeleton } from '@mui/material';

import type { useCalendarFormOptions } from './use-calendar-view';

export function getCalendarFormStatus(
  { types, groups, changed, groupById }: ReturnType<typeof useCalendarFormOptions>,
  audience: string[]
) {
  if (changed) {
    return (
      <Alert severity="warning">Your school context changed. Close and reopen this form.</Alert>
    );
  }
  if (types.isUninitialized || groups.isUninitialized) {
    return <Alert severity="info">Select a school and academic year to continue.</Alert>;
  }
  if (types.isError || groups.isError) {
    const query = types.isError ? types : groups;
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        {types.isError ? 'Could not load calendar types.' : 'Could not load audience groups.'}
      </Alert>
    );
  }
  if (types.isFetching || groups.isFetching || !types.currentData || !groups.currentData) {
    return (
      <Skeleton
        role="status"
        aria-label="Loading calendar options"
        variant="rounded"
        height={160}
      />
    );
  }
  if (audience.some((id) => !groupById.has(id))) {
    return (
      <Alert severity="warning">
        A saved audience group is unavailable. Close and reopen this form to refresh access.
      </Alert>
    );
  }
  return null;
}
