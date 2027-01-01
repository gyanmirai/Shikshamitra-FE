import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import EmailAudienceNotice from 'src/screens/communication/components/EmailAudienceNotice';
import CommunicationChannelChoices from 'src/screens/communication/components/CommunicationChannelChoices';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { useGetNotificationChannelOptionsQuery } from 'src/redux/communication/setting/notificationChannelSettingsApi';

import ChannelFormats from './ChannelFormats';

import type { ISchoolWiseAnnouncement } from '../../type';

export default function DeliveryChannelsSection({
  academicYearId,
  preview,
  previewError,
  isPreviewing = false,
  canPreview = false,
  onPreview,
}: {
  academicYearId?: string;
  preview?: AnnouncementPreview;
  previewError?: string;
  isPreviewing?: boolean;
  canPreview?: boolean;
  onPreview?: () => void;
}) {
  const { values, setFieldValue, setFieldTouched, errors, touched, submitCount } =
    useFormikContext<ISchoolWiseAnnouncement>();
  const channelError =
    touched.notification_preferences || submitCount > 0
      ? errors.notification_preferences
      : undefined;
  const channels = useGetNotificationChannelOptionsQuery(academicYearId || skipToken);
  const configured = (channels.currentData ?? []).filter(
    ({ label }) => toChannelValue(label) !== CommunicationChannelType.Sms
  );
  const previouslySelected = values.notification_preferences.filter(
    (label) =>
      toChannelValue(label) === CommunicationChannelType.Sms ||
      (channels.currentData && !configured.some((option) => option.label === label))
  );
  const options = [
    ...configured.map(({ label }) => ({ label, configured: true })),
    ...previouslySelected.map((label) => ({ label, configured: false })),
  ];

  return (
    <CommunicationChannelChoices
      required
      name="notification_preferences"
      descriptionTooltip="Choose how to deliver the announcement and preview how many recipients each channel can reach."
      loading={channels.isFetching}
      loadError={channels.isError}
      empty={channels.currentData !== undefined && configured.length === 0}
      retry={channels.refetch}
      error={channelError ? String(channelError) : undefined}
      onBlur={() => setFieldTouched('notification_preferences', true)}
      action={
        onPreview && (
          <Stack
            direction="row"
            flexWrap="wrap"
            alignItems="center"
            gap={1}
            justifyContent="flex-end"
          >
            {!isPreviewing && preview && (
              <Typography variant="caption" color="text.secondary" role="status">
                {preview.totalRecipients} recipients · {preview.unreachableRecipients} unreachable
              </Typography>
            )}
            <Button
              type="button"
              variant="outlined"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.eye} />}
              onClick={onPreview}
              disabled={!canPreview}
              loading={isPreviewing}
              loadingPosition="start"
            >
              Preview audience
            </Button>
          </Stack>
        )
      }
      choices={options.map(({ label, configured: isConfigured }) => {
        const checked = values.notification_preferences.includes(label);
        const count =
          label === 'Email' && preview?.email
            ? preview.email.reachable
            : preview?.channels.find((channel) => channel.label === label)?.reachable;
        const availability =
          toChannelValue(label) === CommunicationChannelType.Sms
            ? `${label} (unavailable — remove to schedule)`
            : isConfigured
              ? label
              : `${label} (removed from settings)`;
        return {
          id: label,
          checked,
          onChange: () => {
            const next = checked
              ? values.notification_preferences.filter((value) => value !== label)
              : [...values.notification_preferences, label];
            setFieldValue('notification_preferences', next);
            if (!next.includes('In-App')) setFieldValue('isAllowAcknoledgement', false);
          },
          label:
            isPreviewing && checked ? (
              <Stack component="span" direction="row" alignItems="center" gap={1}>
                {availability}
                <Skeleton aria-hidden variant="rounded" width={44} height={14} />
              </Stack>
            ) : count == null ? (
              availability
            ) : (
              `${availability} (${count} reachable)`
            ),
        };
      })}
    >
      <ChannelFormats />
      {!isPreviewing &&
        preview?.email &&
        (preview.email.missingEmail > 0 || preview.email.reachable === 0) && (
          <EmailAudienceNotice {...preview.email} />
        )}
      {!isPreviewing && preview?.issues.length ? (
        <Alert severity={preview.canSchedule ? 'warning' : 'error'}>
          {preview.issues.map((issue, index) => (
            <Typography key={`${index}-${issue}`} variant="body2">
              {issue}
            </Typography>
          ))}
        </Alert>
      ) : null}
      {!isPreviewing && previewError && <Alert severity="error">{previewError}</Alert>}
    </CommunicationChannelChoices>
  );
}
