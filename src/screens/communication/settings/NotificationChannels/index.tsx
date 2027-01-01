'use client';

import type { RootState } from 'src/redux/store';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useId, useMemo } from 'react';
import { useSelector } from 'react-redux';

import {
  Box,
  Alert,
  Stack,
  Button,
  Switch,
  Divider,
  Skeleton,
  Typography,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';
import { hasGrantedPermission } from 'src/utils/permissions';

import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { FormSectionCard } from 'src/components/form-section-card';
import { SetupGuideManagerHeader } from 'src/components/setup-flow/setup-guide-manager-header';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';

import { channelLabel } from 'src/redux/communication/communicationMappers';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';
import {
  useGetNotificationChannelSettingsQuery,
  useUpdateNotificationChannelSettingsMutation,
} from 'src/redux/communication/setting/notificationChannelSettingsApi';

const channels = [
  {
    id: CommunicationChannelType.Sms,
    icon: 'mdi:message-text-outline',
    description: 'SMS delivery is currently unavailable.',
  },
  {
    id: CommunicationChannelType.InApp,
    icon: 'mdi:bell-outline',
    description: 'Notifications inside ShikshaMitra.',
  },
  {
    id: CommunicationChannelType.WhatsApp,
    icon: 'mdi:whatsapp',
    description: 'Messages delivered through WhatsApp.',
  },
  {
    id: CommunicationChannelType.Email,
    icon: 'mdi:email-outline',
    description: 'Messages sent to email inboxes.',
  },
] as const;

const validationSchema = Yup.object({
  channels: Yup.array().min(1, 'Select at least one notification channel.'),
});

export default function NotificationChannelsSettings() {
  const fieldId = useId();
  const canSave = useSelector((state: RootState) =>
    hasGrantedPermission(
      state.auth.permissions,
      communicationPermissions.settings.manageProviderSettings
    )
  );
  const { currentData, isLoading, isError, refetch } = useGetNotificationChannelSettingsQuery();
  const [updateChannels] = useUpdateNotificationChannelSettingsMutation();
  // Keep the last successful save as the reset baseline while the query refetches.
  const initialValues = useMemo(
    () => ({
      channels: (currentData ?? []).filter((channel) => channel !== CommunicationChannelType.Sms),
    }),
    [currentData]
  );
  const formik = useFormik<{ channels: CommunicationChannelType[] }>({
    initialValues,
    validationSchema,
    enableReinitialize: true,
    onSubmit: async (values, { resetForm }) => {
      if (!currentData || !canSave) return;
      try {
        const selected = values.channels.filter(
          (channel) => channel !== CommunicationChannelType.Sms
        );
        const saved = await updateChannels(selected).unwrap();
        resetForm({
          values: { channels: saved.filter((channel) => channel !== CommunicationChannelType.Sms) },
        });
        shikshaMitraToast.success({ message: 'Notification channels saved.' });
      } catch {
        shikshaMitraToast.error({ message: 'Could not save notification channels. Try again.' });
      }
    },
  });

  const readOnly = !canSave || formik.isSubmitting;
  const channelError =
    canSave &&
    (formik.touched.channels || formik.submitCount > 0) &&
    typeof formik.errors.channels === 'string'
      ? formik.errors.channels
      : undefined;
  const errorId = `${fieldId}-error`;

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <Stack component="form" id={fieldId} onSubmit={formik.handleSubmit} spacing={0.5}>
        <SetupGuideManagerHeader
          editorOpen={formik.dirty || formik.isSubmitting}
          heading="Notification Channels"
          description="Choose which notification channels are available for announcements, meetings, and events."
          links={[
            { name: 'Communication', href: communicationPaths.dashboard },
            { name: 'Settings' },
            { name: 'Notification Channels' },
          ]}
          slotProps={{ action: { alignSelf: { xs: 'flex-end', md: 'center' } } }}
          action={
            canSave &&
            currentData && (
              <Stack direction="row" spacing={1}>
                <Button
                  type="button"
                  variant="outlined"
                  size="small"
                  color="inherit"
                  disabled={!formik.dirty || formik.isSubmitting}
                  startIcon={<Iconify icon={GlobalIcons.resetIcon} width={18} />}
                  onClick={() => formik.resetForm()}
                >
                  Reset
                </Button>
                <LoadingButton
                  type="submit"
                  form={fieldId}
                  variant="contained"
                  size="small"
                  color="inherit"
                  loading={formik.isSubmitting}
                  startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
                >
                  Save
                </LoadingButton>
              </Stack>
            )
          }
        />
        <Box sx={{ px: 1 }}>
          {isError && !currentData && (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={() => refetch()}>
                  Retry
                </Button>
              }
            >
              Could not load notification channels.
            </Alert>
          )}
          {!canSave && currentData && (
            <Alert severity="info" sx={{ mb: 1.5 }}>
              You have view-only access to notification channel settings.
            </Alert>
          )}
          {(isLoading || currentData) && (
            <CompactHeaderHelpContext.Provider value>
              <FormSectionCard
                title="Available channels"
                descriptionTooltip="Enabled channels appear as options when staff send supported notifications."
                sx={{ boxShadow: 'none' }}
              >
                <Box
                  component="fieldset"
                  aria-label="Available notification channels"
                  aria-busy={isLoading || formik.isSubmitting}
                  aria-invalid={channelError ? true : undefined}
                  aria-describedby={channelError ? errorId : undefined}
                  disabled={readOnly}
                  sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}
                >
                  <Stack divider={<Divider />}>
                    {isLoading &&
                      channels.map(({ id }) => (
                        <Stack
                          key={id}
                          direction="row"
                          alignItems="center"
                          spacing={1.25}
                          sx={{ minHeight: 65, px: 1 }}
                        >
                          <Skeleton variant="rounded" width={38} height={38} />
                          <Skeleton width="42%" />
                          <Box sx={{ flex: 1 }} />
                          <Skeleton variant="rounded" width={26} height={16} />
                        </Stack>
                      ))}
                    {currentData &&
                      channels.map(({ id, icon, description }) => {
                        const unavailable = id === CommunicationChannelType.Sms;
                        const checked = !unavailable && formik.values.channels.includes(id);
                        const labelId = `${fieldId}-${id}`;
                        const descriptionId = `${labelId}-description`;
                        return (
                          <FormControlLabel
                            key={id}
                            sx={{
                              m: 0,
                              px: 1,
                              py: 0.75,
                              gap: 1,
                              minHeight: 65,
                              width: 1,
                              justifyContent: 'space-between',
                              borderRadius: 1,
                              '&:hover:not(.Mui-disabled)': { bgcolor: 'action.hover' },
                              '&:has(input:focus-visible)': {
                                outline: '2px solid',
                                outlineColor: 'primary.main',
                                outlineOffset: -2,
                              },
                            }}
                            labelPlacement="start"
                            label={
                              <Stack
                                component="span"
                                direction="row"
                                alignItems="center"
                                spacing={1.25}
                              >
                                <Box
                                  component="span"
                                  sx={{
                                    display: 'inline-grid',
                                    placeItems: 'center',
                                    width: 38,
                                    height: 38,
                                    flexShrink: 0,
                                    borderRadius: 1.25,
                                    bgcolor: checked ? 'primary.lighter' : 'background.neutral',
                                    color: checked ? 'primary.darker' : 'text.secondary',
                                  }}
                                >
                                  <Iconify icon={icon} aria-hidden />
                                </Box>
                                <Stack component="span" spacing={0.25}>
                                  <Typography component="span" id={labelId} variant="subtitle2">
                                    {channelLabel(id)}
                                  </Typography>
                                  <Typography
                                    component="span"
                                    id={descriptionId}
                                    variant="body2"
                                    color="text.secondary"
                                  >
                                    {description}
                                  </Typography>
                                </Stack>
                              </Stack>
                            }
                            control={
                              <Switch
                                name="channels"
                                size="small"
                                checked={checked}
                                disabled={readOnly || unavailable}
                                slotProps={{
                                  input: {
                                    'aria-labelledby': labelId,
                                    'aria-describedby': descriptionId,
                                    role: 'switch',
                                  },
                                }}
                                onChange={(_, nextChecked) => {
                                  if (unavailable || readOnly) return;
                                  const selected = channels
                                    .map((channel) => channel.id)
                                    .filter((channel) => channel !== CommunicationChannelType.Sms)
                                    .filter((channel) =>
                                      channel === id
                                        ? nextChecked
                                        : formik.values.channels.includes(channel)
                                    );
                                  formik.setFieldTouched('channels', true, false);
                                  formik.setFieldValue('channels', selected);
                                }}
                              />
                            }
                          />
                        );
                      })}
                  </Stack>
                  {channelError && (
                    <FormHelperText id={errorId} role="alert" error sx={{ mx: 1, mt: 1 }}>
                      {channelError}
                    </FormHelperText>
                  )}
                </Box>
              </FormSectionCard>
            </CompactHeaderHelpContext.Provider>
          )}
        </Box>
      </Stack>
    </BackPopUpChecked>
  );
}
