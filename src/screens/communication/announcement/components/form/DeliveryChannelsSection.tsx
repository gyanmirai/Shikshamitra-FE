import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useFormikContext } from 'formik';
import { skipToken } from '@reduxjs/toolkit/query';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import {
  Alert,
  Stack,
  Button,
  Skeleton,
  Checkbox,
  Typography,
  FormControlLabel,
} from '@mui/material';
import { useGetNotificationChannelOptionsQuery } from 'src/redux/communication/setting/notificationChannelSettingsApi';
import CommunicationChannelChoices from 'src/screens/communication/components/CommunicationChannelChoices';
import EmailAudienceNotice from 'src/screens/communication/components/EmailAudienceNotice';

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
  const configured = channels.currentData ?? [];
  const canAcknowledge = values.notification_preferences.includes('In-App');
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
    <CommunicationChannelChoices
      required
      hideErrorText
      name="notification_preferences"
      descriptionTooltip="Choose how to deliver the announcement and preview how many recipients each channel can reach."
      loading={channels.isFetching}
      loadError={channels.isError}
      empty={channels.currentData?.length === 0}
      retry={channels.refetch}
      error={channelError ? String(channelError) : undefined}
      onBlur={() => setFieldTouched('notification_preferences', true)}
      sideControl={
        canAcknowledge && (
          <FormControlLabel
            control={
              <Checkbox
                checked={values.isAllowAcknoledgement}
                onChange={(event) => setFieldValue('isAllowAcknoledgement', event.target.checked)}
              />
            }
            label="Require acknowledgement"
            sx={{ m: 0, flexShrink: 0, alignSelf: { xs: 'flex-start', sm: 'auto' } }}
          />
        )
      }
      choices={options.map(({ label, configured: isConfigured }) => {
        const checked = values.notification_preferences.includes(label);
        const count =
          label === 'Email' && preview?.email
            ? undefined
            : preview?.channels.find((channel) => channel.label === label)?.reachable;
        const availability = isConfigured ? label : `${label} (removed from settings)`;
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
      {!isPreviewing && preview?.email && <EmailAudienceNotice {...preview.email} />}
      {onPreview && (
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.5}>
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
          {!isPreviewing && preview && (
            <Typography variant="caption" color="text.secondary" role="status">
              {preview.totalRecipients} recipients · {preview.unreachableRecipients} unreachable
            </Typography>
          )}
        </Stack>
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
