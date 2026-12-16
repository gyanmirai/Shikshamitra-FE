import type { AnnouncementPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { LoadingButton } from '@mui/lab';
import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Alert, Stack, Button, Typography } from '@mui/material';

import { formatAnnouncementDateTime } from '../../announcementDateTime';

import type { ISchoolWiseAnnouncement } from '../../type';

export default function ReviewSection({
  academicYear,
  preview,
  error,
  isPreviewing,
  canPreview,
  onPreview,
}: {
  academicYear: string;
  preview?: AnnouncementPreview;
  error?: string;
  isPreviewing: boolean;
  canPreview: boolean;
  onPreview: () => void;
}) {
  const { values } = useFormikContext<ISchoolWiseAnnouncement>();
  const audience =
    values.audienceMode === 'AutoGroup'
      ? values.autoGroup?.roles.join(', ')
      : values.audience
          .filter((item) => item.kind === 'group')
          .map((item) => item.label)
          .join(', ');

  const facts = [
    ['Academic year', academicYear],
    ['Audience', audience || '—'],
    ['Publish date and time', formatAnnouncementDateTime(values.startDate)],
    ['Due date and time', formatAnnouncementDateTime(values.endDate)],
    ['Unique recipients', preview?.totalRecipients ?? '—'],
    ['Unreachable recipients', preview?.unreachableRecipients ?? '—'],
  ];

  return (
    <FormSectionCard
      title="Review and Save"
      icon={GlobalIcons.eye}
      descriptionTooltip="Review the audience, delivery availability, and timing before saving."
    >
      <Grid container spacing={2}>
        {facts.map(([label, value]) => (
          <Grid key={label} size={{ xs: 12, sm: 6 }}>
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="body2">{value}</Typography>
          </Grid>
        ))}
      </Grid>

      {preview && (preview.issues.length > 0 || preview.unreachableRecipients > 0) && (
        <Alert severity={preview.canSchedule ? 'warning' : 'error'}>
          {preview.unreachableRecipients > 0 && (
            <Typography variant="body2">
              Some recipients cannot be reached through the selected channels.
            </Typography>
          )}
          <Stack spacing={0.5}>
            {preview.issues.map((issue, index) => (
              <Typography key={`${index}-${issue}`} variant="body2">
                {issue}
              </Typography>
            ))}
          </Stack>
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        <LoadingButton
          type="button"
          variant="outlined"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.eye} />}
          onClick={onPreview}
          loading={isPreviewing}
          disabled={!canPreview}
        >
          Preview audience
        </LoadingButton>
        {values.notification_preferences.length > 0 && (
          <Button
            type="button"
            size="small"
            variant="outlined"
            onClick={() => {
              const formats = document.getElementById('announcement-channel-format');
              formats?.scrollIntoView({ block: 'start' });
              formats?.focus({ preventScroll: true });
            }}
          >
            Review channel formats
          </Button>
        )}
      </Stack>
    </FormSectionCard>
  );
}
