import { Alert, Stack, Button, MenuItem } from '@mui/material';

import { DrawerSelectField } from './HRPolicySharedUI';
import { ActivePolicyPicker } from './ActivePolicyPicker';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function PolicyCalendarPicker({
  ctx,
  value,
  onChange,
}: {
  ctx: HRPolicyWorkspaceContext;
  value: string;
  onChange: (calendarId: string) => void;
}) {
  const {
    academicYearId,
    activeCalendars,
    calendarsLoading,
    calendarsError,
    hasMoreCalendars,
    calendarDetailError,
    refetchCalendarDetail,
  } = ctx;
  const selected = activeCalendars.find((item) => item.id === value);
  const label = 'Work Calendar *';
  if (hasMoreCalendars) {
    return (
      <Stack spacing={1}>
        <ActivePolicyPicker
          kind="calendar"
          academicYearId={academicYearId}
          label={label}
          selectedId={value}
          selectedName={selected?.name}
          onChange={(choice) => onChange(choice?.id || '')}
        />
        {calendarDetailError && (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={() => refetchCalendarDetail()}>
                Retry
              </Button>
            }
          >
            The selected calendar is unavailable. Retry or choose another active calendar.
          </Alert>
        )}
      </Stack>
    );
  }
  return (
    <DrawerSelectField
      label={label}
      value={selected?.id || ''}
      disabled={calendarsLoading || Boolean(calendarsError) || activeCalendars.length === 0}
      onChange={(event) => onChange(event.target.value)}
    >
      {calendarsLoading && <MenuItem disabled>Loading work calendars</MenuItem>}
      {activeCalendars.map((item) => (
        <MenuItem key={item.id} value={item.id}>
          {item.name}
        </MenuItem>
      ))}
    </DrawerSelectField>
  );
}
