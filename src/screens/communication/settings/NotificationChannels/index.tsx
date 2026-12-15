'use client';

import type { RootState } from 'src/redux/store';

import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Checkbox,
  Skeleton,
  FormControlLabel,
} from '@mui/material';
import {
  useGetNotificationChannelSettingsQuery,
  useUpdateNotificationChannelSettingsMutation,
} from 'src/redux/communication/setting/notificationChannelSettingsApi';

const channels = [
  { id: CommunicationChannelType.Sms, icon: 'mdi:message-text-outline' },
  { id: CommunicationChannelType.InApp, icon: 'mdi:bell-outline' },
  { id: CommunicationChannelType.WhatsApp, icon: 'mdi:whatsapp' },
  { id: CommunicationChannelType.Email, icon: 'mdi:email-outline' },
] as const;

export default function NotificationChannelsSettings() {
  const canSave = useSelector((state: RootState) =>
    hasGrantedPermission(
      state.auth.permissions,
      communicationPermissions.settings.manageProviderSettings
    )
  );
  const { currentData, isLoading, isError, refetch } = useGetNotificationChannelSettingsQuery();
  const [updateChannels] = useUpdateNotificationChannelSettingsMutation();
  const formik = useFormik({
    initialValues: { channels: currentData ?? [] },
    enableReinitialize: true,
    onSubmit: async (values, { resetForm }) => {
      if (!currentData || !canSave) return;
      try {
        const saved = await updateChannels(values.channels).unwrap();
        resetForm({ values: { channels: saved } });
        shikshaMitraToast.success({ message: 'Notification channels saved.' });
      } catch {
        shikshaMitraToast.error({ message: 'Could not save notification channels. Try again.' });
      }
    },
  });

  return (
    <>
      <CustomBreadcrumbs
        heading="Notification Channels"
        description="Choose which notification channels are available for announcements, meetings, and events."
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Settings' },
          { name: 'Notification Channels' },
        ]}
        sx={{ px: 1 }}
      />
      {isError && !currentData && (
        <Alert severity="error" action={<Button onClick={() => refetch()}>Retry</Button>}>
          Could not load notification channels.
        </Alert>
      )}
      {!canSave && currentData && (
        <Alert severity="info" sx={{ mx: 1, mb: 2 }}>
          You have view-only access to notification channel settings.
        </Alert>
      )}
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <Stack component="form" onSubmit={formik.handleSubmit} spacing={2} sx={{ px: 1 }}>
          <Box
            component="fieldset"
            aria-label="Available notification channels"
            aria-busy={isLoading}
            disabled={!canSave || formik.isSubmitting}
            sx={{
              border: 0,
              m: 0,
              p: 0,
              minWidth: 0,
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 2,
            }}
          >
            {isLoading &&
              channels.map(({ id }) => <Skeleton key={id} variant="rounded" height={80} />)}
            {currentData &&
              channels.map(({ id, icon }) => {
                const checked = formik.values.channels.includes(id);
                return (
                  <Card
                    key={id}
                    variant="outlined"
                    sx={{ borderColor: checked ? 'primary.main' : 'divider' }}
                  >
                    <FormControlLabel
                      name="channels"
                      sx={{ m: 0, p: 2, minHeight: 80, width: 1, justifyContent: 'space-between' }}
                      labelPlacement="start"
                      label={
                        <Stack component="span" direction="row" alignItems="center" spacing={1}>
                          <Iconify icon={icon} aria-hidden />
                          <Box component="span" sx={{ typography: 'subtitle2' }}>
                            {channelLabel(id)}
                          </Box>
                        </Stack>
                      }
                      control={
                        <Checkbox
                          checked={checked}
                          disabled={!canSave || formik.isSubmitting}
                          onChange={(_, nextChecked) => {
                            const selected = channels
                              .map((channel) => channel.id)
                              .filter((channel) =>
                                channel === id
                                  ? nextChecked
                                  : formik.values.channels.includes(channel)
                              );
                            formik.setFieldValue('channels', selected);
                          }}
                        />
                      }
                    />
                  </Card>
                );
              })}
          </Box>
          {canSave && currentData && (
            <LoadingButton
              type="submit"
              variant="contained"
              size="small"
              loading={formik.isSubmitting}
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              sx={{ alignSelf: 'flex-end' }}
            >
              Save
            </LoadingButton>
          )}
        </Stack>
      </BackPopUpChecked>
    </>
  );
}
