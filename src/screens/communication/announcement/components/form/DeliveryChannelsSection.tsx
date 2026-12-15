import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { FormSectionCard } from 'src/components/form-section-card';
import { Alert, Stack, Button, Checkbox, Typography, FormControlLabel } from '@mui/material';
import { useGetNotificationChannelOptionsQuery } from 'src/redux/communication/setting/notificationChannelSettingsApi';

import type { ISchoolWiseAnnouncement } from '../../type';

export default function DeliveryChannelsSection({
  academicYearId,
  preview,
}: {
  academicYearId?: string;
  preview?: AnnouncementPreview;
}) {
  const { values, setFieldValue, errors, touched } = useFormikContext<ISchoolWiseAnnouncement>();
  const channels = useGetNotificationChannelOptionsQuery(academicYearId || skipToken);
  const configured = channels.currentData ?? [];
  const previouslySelected = channels.currentData
    ? values.notification_preferences.filter(
        (label) => !configured.some((option) => option.label === label)
      )
    : [];
  const options = [
    ...configured.map(({ label }) => ({ label, configured: true })),
    ...previouslySelected.map((label) => ({ label, configured: false })),
  ];

  return (
    <FormSectionCard
      title="Channels"
      icon={GlobalIcons.sendNotification}
      descriptionTooltip="Choose from the channels saved in Communication settings. Delivery requires an active provider."
    >
      {channels.isFetching && <Typography variant="body2">Loading channels…</Typography>}
      {channels.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => channels.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load configured delivery channels.
        </Alert>
      )}
      {channels.currentData?.length === 0 && (
        <Alert severity="info">No delivery channels are configured.</Alert>
      )}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {options.map(({ label, configured: isConfigured }) => {
          const checked = values.notification_preferences.includes(label);
          const count = preview?.channels.find((channel) => channel.label === label)?.reachable;
          const availability = isConfigured ? label : `${label} (removed from settings)`;
          return (
            <FormControlLabel
              key={label}
              control={
                <Checkbox
                  checked={checked}
                  onChange={() => {
                    const next = checked
                      ? values.notification_preferences.filter((value) => value !== label)
                      : [...values.notification_preferences, label];
                    setFieldValue('notification_preferences', next);
                    if (!next.includes('In-App')) setFieldValue('isAllowAcknoledgement', false);
                  }}
                />
              }
              label={count == null ? availability : `${availability} (${count} reachable)`}
            />
          );
        })}
      </Stack>
      {touched.notification_preferences && errors.notification_preferences && (
        <Typography color="error" variant="caption">
          {String(errors.notification_preferences)}
        </Typography>
      )}
    </FormSectionCard>
  );
}
