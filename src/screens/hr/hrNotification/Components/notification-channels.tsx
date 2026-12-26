import type { HrNotificationSettings } from 'src/redux/hr/hr-notification-events-api';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Alert, Stack, Button, Divider, Typography, DialogActions } from '@mui/material';

import { TestEmail } from './test-email';

type Props = { settings: HrNotificationSettings; testOwner?: string; busy: boolean };

export function NotificationChannels({ settings, testOwner, busy }: Props) {
  const [open, setOpen] = useState(false);
  const { events, isDeliveryAvailable, isEmailConfigured } = settings;
  const available = events.filter((event) => !event.isRemoved);
  const enabled = available.filter((event) => event.enabled).length;
  const pending = available.some((event) => !event.concurrencyStamp);
  const emails = events.filter((event) => event.enabled && event.emailEnabled).length;
  const channels = [
    {
      name: 'In app',
      icon: GlobalIcons.bell,
      state: isDeliveryAvailable ? 'Enabled' : 'Paused',
      detail:
        'Eligible staff see alerts in the bell and inbox. The system checks their access again before delivery.',
    },
    {
      name: 'Email',
      icon: GlobalIcons.email,
      state: isEmailConfigured ? 'Configured' : 'Setup needed',
      detail: isEmailConfigured
        ? 'Email goes to the address on each active school login. A configured provider does not confirm mailbox receipt.'
        : 'Ask the platform administrator to configure the school sender and SMTP provider before turning on email.',
    },
    {
      name: 'WhatsApp',
      icon: 'mdi:whatsapp',
      state: 'Planned',
      detail:
        'Requires a business account, registered number, approved message templates and staff opt-in. HR cannot send WhatsApp messages yet.',
    },
    {
      name: 'SMS',
      icon: 'mdi:message-text-outline',
      state: 'Planned',
      detail:
        'Requires a text message provider, sender ID, registered templates where required and staff consent. HR cannot send text messages yet.',
    },
  ];
  return (
    <>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={0.75}
      >
        <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" alignItems="center">
          <Typography variant="subtitle2" sx={{ display: { xs: 'none', sm: 'block' } }}>
            {pending ? 'School settings' : 'Saved settings'}
          </Typography>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon={GlobalIcons.bell} width={17} color="text.secondary" />
            <Typography variant="body2">
              In app {enabled}/{available.length}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon={GlobalIcons.email} width={17} color="text.secondary" />
            <Typography variant="body2">
              Email {emails}/{available.filter((event) => event.supportsEmail).length}
            </Typography>
          </Stack>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {testOwner && isEmailConfigured && isDeliveryAvailable && (
            <TestEmail owner={testOwner} disabled={busy} />
          )}
          <Button
            color="inherit"
            size="small"
            variant="outlined"
            onClick={() => setOpen(true)}
            aria-label="Delivery channels"
          >
            Channels
          </Button>
        </Stack>
      </Stack>
      {!isDeliveryAvailable && (
        <Alert severity="warning">Delivery is paused. Contact your platform administrator.</Alert>
      )}
      {!isEmailConfigured && (
        <Alert severity="info" variant="outlined">
          Set up a school email provider before turning on email. Existing email selections can
          still be switched off.
        </Alert>
      )}
      {pending && (
        <Alert severity="info">
          The first HR event, a settings change or background setup activates these defaults.
        </Alert>
      )}
      {open && (
        <CustomDialog
          open
          title="Delivery Channels"
          titleInfo="Availability for HR events at this school."
          maxWidth="sm"
          hasForm={false}
          guardUnsavedChanges={false}
          handleClose={() => setOpen(false)}
        >
          <DialogScrollContent>
            <Stack spacing={2} divider={<Divider />}>
              {channels.map(({ name, icon, state, detail }) => (
                <Box key={name}>
                  <Stack direction="row" alignItems="center" spacing={1} mb={0.5}>
                    <Iconify icon={icon} width={20} />
                    <Typography variant="subtitle2" sx={{ flex: 1 }}>
                      {name}
                    </Typography>
                    <Label
                      color={
                        state === 'Planned'
                          ? 'default'
                          : state === 'Setup needed' || state === 'Paused'
                            ? 'warning'
                            : 'success'
                      }
                    >
                      {state}
                    </Label>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {detail}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </DialogScrollContent>
          <DialogActions>
            <Button variant="contained" color="inherit" onClick={() => setOpen(false)}>
              Close
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
    </>
  );
}
