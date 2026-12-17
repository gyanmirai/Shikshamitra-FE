import type { ScheduleInput, SchedulePreview } from 'src/redux/communication/schoolScheduleApi';

import {
  Alert,
  Stack,
  Table,
  Button,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  DialogActions,
} from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import { displayLocationMode } from './schedulePresentation';
import EmailAudienceNotice from '../components/EmailAudienceNotice';

export default function ScheduleReviewDialog({
  form,
  preview,
  scheduled,
  saving,
  onClose,
  onConfirm,
}: {
  form: ScheduleInput;
  preview: SchedulePreview;
  scheduled: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { recipients, required, optional, occurrenceCount, dates, warnings, conflicts } = preview;
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: form.timeZone,
  });
  const timeFormat = new Intl.DateTimeFormat(undefined, {
    timeStyle: 'short',
    timeZone: form.timeZone,
  });
  const inviteeLabel = recipients === 1 ? 'unique invitee' : 'unique invitees';
  const occurrenceLabel = occurrenceCount === 1 ? 'occurrence' : 'occurrences';
  const truncated = occurrenceCount !== null && occurrenceCount > dates.length;
  const confirmLabel = scheduled ? 'Save changes' : 'Schedule';
  const savingLabel = scheduled ? 'Saving changes…' : 'Scheduling…';

  return (
    <CustomDialog
      open
      title={scheduled ? 'Confirm Changes' : 'Review Schedule'}
      titleIcon={<Iconify icon={GlobalIcons.calendar} sx={{ color: 'text.secondary' }} />}
      titleInfo="Check the audience, delivery channels and timing before confirming."
      closeButtonLabel="Close schedule review"
      handleClose={onClose}
      guardUnsavedChanges={false}
      disableClose={saving}
      hasForm={false}
      maxWidth="sm"
      paperProps={{ sx: { backgroundImage: 'none' } }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          <Stack spacing={0.25} sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary">
              {form.kind}
            </Typography>
            <Typography component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
              {form.title}
            </Typography>
          </Stack>

          {conflicts.map((conflict) => (
            <Alert severity="error" key={conflict}>
              {conflict}
            </Alert>
          ))}
          {warnings.map((warning) => (
            <Alert severity="warning" key={warning}>
              {warning}
            </Alert>
          ))}
          {preview.email && <EmailAudienceNotice {...preview.email} />}

          <DetailSection
            title="Schedule Details"
            icon={GlobalIcons.documentIcon}
            helpText="Audience totals are based on the people eligible to receive this schedule."
          >
            <DetailGrid desktopColumns={2}>
              <DetailField
                label="Audience"
                value={`${recipients} ${inviteeLabel}`}
                secondary={
                  form.kind === 'Meeting'
                    ? `${required} required · ${optional} optional`
                    : undefined
                }
              />
              <DetailField
                label="Occurrences"
                value={
                  occurrenceCount === null
                    ? 'Open-ended series'
                    : `${occurrenceCount} ${occurrenceLabel}`
                }
              />
              <DetailField
                label="Location"
                value={displayLocationMode[form.locationMode]}
                secondary={form.locationMode !== 'Online' && form.venue ? form.venue : undefined}
              />
              <DetailField
                label="Delivery channels"
                value={
                  form.channels.length
                    ? form.channels.map(channelLabel).join(', ')
                    : 'Calendar entry only'
                }
              />
            </DetailGrid>
          </DetailSection>

          {dates.length > 0 && (
            <DetailSection
              title="Dates and Times"
              icon={GlobalIcons.calendar}
              helpText="These are the dates and times invitees will see."
              contentSpacing={1}
            >
              {(truncated || occurrenceCount === null) && (
                <Typography variant="body2" color="text.secondary">
                  {truncated
                    ? `Showing the first ${dates.length} of ${occurrenceCount} occurrences.`
                    : `Showing the first ${dates.length} occurrences.`}
                </Typography>
              )}
              <Table
                aria-label="Occurrence dates and times"
                size="small"
                sx={{ tableLayout: 'fixed' }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Time</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {dates.map((item) => {
                    const start = new Date(item.start);
                    // The end of an all-day entry is exclusive.
                    const end = new Date(Date.parse(item.end) - (form.allDay ? 1 : 0));
                    return (
                      <TableRow key={item.key}>
                        <TableCell component="th" scope="row" sx={{ fontWeight: 'medium' }}>
                          {dateFormat.formatRange(start, end)}
                        </TableCell>
                        <TableCell sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {form.allDay
                            ? 'All day'
                            : `${timeFormat.format(start)} – ${timeFormat.format(end)}`}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </DetailSection>
          )}
        </Stack>
      </DialogScrollContent>

      <DialogActions sx={{ borderTop: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          size="small"
          color="inherit"
          variant="contained"
          disabled={conflicts.length > 0}
          loading={saving}
          loadingPosition="start"
          startIcon={<Iconify icon={GlobalIcons.calendar} />}
          onClick={onConfirm}
        >
          {saving ? savingLabel : confirmLabel}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
