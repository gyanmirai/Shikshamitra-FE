import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  List,
  Alert,
  Stack,
  Switch,
  Skeleton,
  ListItem,
  Typography,
  ListItemText,
  FormControlLabel,
} from '@mui/material';
import {
  type HrNotificationEvent,
  useHrNotificationEventsQuery,
  useSaveHrNotificationEventMutation,
} from 'src/redux/hr/hr-notification-events-api';

import { ReadFailure, useNotificationAccess } from './notification-history';

// The server decides the final recipients. These lines describe them for the person choosing.
const eventText: Record<string, [label: string, recipients: string]> = {
  'HR.Leave.Submitted': ['Leave request submitted', 'Reporting managers and school administrators'],
  'HR.Leave.PendingReminder': [
    'Leave request still waiting two days before it starts',
    'Reporting managers and school administrators',
  ],
  'HR.Leave.Approved': ['Leave approved', 'The staff member'],
  'HR.Leave.Rejected': ['Leave rejected', 'The staff member'],
  'HR.Leave.Cancelled': ['Leave cancelled by someone else', 'The staff member'],
  'HR.LeaveCredit.ReviewRequested': [
    'Leave credit waiting for review',
    'Reporting managers and school administrators',
  ],
  'HR.LeaveCredit.Approved': ['Leave credit approved', 'The staff member'],
  'HR.LeaveCredit.Declined': ['Leave credit declined', 'The staff member'],
  'HR.Payroll.ApprovalRequested': [
    'Payroll waiting for approval',
    'The payroll approver or section reviewers',
  ],
  'HR.Payroll.Approved': ['Payroll approved', 'The person who submitted it'],
  'HR.Payroll.Returned': ['Payroll returned', 'The person who submitted it'],
  'HR.Payslip.Issued': ['Payslip issued', 'The staff member'],
  'HR.Payslip.Corrected': ['Corrected payslip issued', 'The staff member'],
  'HR.PayslipCorrection.ApprovalRequested': [
    'Payslip correction waiting for approval',
    'The payroll approver',
  ],
  'HR.ExitCorrection.Requested': [
    'Exit correction waiting for a decision',
    'Staff who may decide it',
  ],
  'HR.ExitCorrection.Decided': ['Exit correction decided', 'The person who requested it'],
  'HR.Onboarding.Submitted': ['Staff application submitted', 'Onboarding staff'],
  'HR.Appraisal.Published': ['Appraisal published', 'The staff member'],
};

export default function HrEventSettings() {
  const { owner, view, enable } = useNotificationAccess();
  if (!view || !owner)
    return (
      <Alert severity="info">Sign in with notification access to review HR notifications.</Alert>
    );
  return <EventList key={owner} owner={owner} canManage={enable} />;
}

function EventList({ owner, canManage }: { owner: string; canManage: boolean }) {
  const query = useHrNotificationEventsQuery(owner, { refetchOnMountOrArgChange: true });
  const [save] = useSaveHrNotificationEventMutation();
  const [saving, setSaving] = useState('');
  const settings = query.currentData;

  if (query.isError) return <ReadFailure error={query.error} retry={query.refetch} />;
  if (!settings)
    return <Skeleton aria-label="Loading HR notifications" variant="rounded" height={320} />;

  const change = async (
    event: HrNotificationEvent,
    next: Partial<Pick<HrNotificationEvent, 'enabled' | 'emailEnabled'>>
  ) => {
    setSaving(event.eventKey);
    const { eventKey, enabled, emailEnabled, concurrencyStamp } = event;
    const result = await save({
      owner,
      eventKey,
      enabled,
      emailEnabled,
      concurrencyStamp,
      ...next,
    });
    if (result.error)
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(result.error).detail || 'The notification setting was not saved.',
      });
    else
      shikshaMitraToast.success({
        message: `${eventText[eventKey]?.[0] ?? 'Notification'} updated.`,
      });
    setSaving('');
  };
  const categories = [...new Set(settings.events.map((event) => event.category))];
  const locked = !canManage || Boolean(saving) || query.isFetching;

  return (
    <Stack spacing={2}>
      <Stack spacing={0.5}>
        <Typography variant="h6">HR Events</Typography>
        <Typography variant="body2" color="text.secondary">
          Each event appears in the recipient&apos;s notifications. Changes apply to the whole
          school and to new events only. Email is optional and uses the active school login address.
        </Typography>
      </Stack>
      {!settings.isDeliveryAvailable && (
        <Alert severity="warning">
          Notification delivery is currently switched off for this school. Contact your platform
          administrator.
        </Alert>
      )}
      {!settings.isEmailConfigured && (
        <Alert severity="info" variant="outlined">
          Set up a school email provider before turning on email.
        </Alert>
      )}
      {categories.map((category) => (
        <Stack key={category} spacing={0.5}>
          <Typography variant="subtitle1" component="h3">
            {category}
          </Typography>
          <List disablePadding aria-label={`${category} notifications`}>
            {settings.events
              .filter((event) => event.category === category)
              .map((event) => {
                const [label, recipients] = eventText[event.eventKey] ?? [event.eventKey, ''];
                return (
                  <ListItem
                    key={event.eventKey}
                    divider
                    disableGutters
                    sx={{ gap: 1, flexWrap: 'wrap' }}
                  >
                    <ListItemText
                      sx={{ flex: '1 1 240px', minWidth: 0 }}
                      primary={label}
                      secondary={
                        event.supportsEmail
                          ? recipients
                          : `${recipients}. Payslip delivery sends its own email.`
                      }
                    />
                    <Stack direction="row" flexShrink={0}>
                      <FormControlLabel
                        label="In app"
                        control={
                          <Switch
                            size="small"
                            checked={event.enabled}
                            disabled={locked}
                            slotProps={{ input: { 'aria-label': `${label}: in app` } }}
                            onChange={(_, enabled) =>
                              change(
                                event,
                                enabled ? { enabled } : { enabled, emailEnabled: false }
                              )
                            }
                          />
                        }
                      />
                      <FormControlLabel
                        label="Email"
                        sx={{ visibility: event.supportsEmail ? undefined : 'hidden' }}
                        control={
                          <Switch
                            size="small"
                            checked={event.emailEnabled}
                            disabled={
                              locked ||
                              !event.enabled ||
                              (!settings.isEmailConfigured && !event.emailEnabled)
                            }
                            slotProps={{ input: { 'aria-label': `${label}: email` } }}
                            onChange={(_, emailEnabled) => change(event, { emailEnabled })}
                          />
                        }
                      />
                    </Stack>
                  </ListItem>
                );
              })}
          </List>
        </Stack>
      ))}
    </Stack>
  );
}
