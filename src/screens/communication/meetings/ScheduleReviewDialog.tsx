import type { ScheduleInput, SchedulePreview } from 'src/redux/communication/schoolScheduleApi';

import { useId, useState } from 'react';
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

import { displayLocationMode, scheduleSections } from './schedulePresentation';
import { formatRepeatDescription } from './ScheduleRepeatFields';
import ScheduleMessageContent from './ScheduleMessageContent';

const unlinkedCalendarWarning = 'Some invitees have no linked account for their in-app calendar.';

export default function ScheduleReviewDialog({
  form,
  preview,
  categoryName,
  scheduled,
  saving,
  onClose,
  onConfirm,
}: {
  form: ScheduleInput;
  preview: SchedulePreview;
  categoryName?: string;
  scheduled: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { recipients, required, optional, occurrenceCount, dates, warnings, conflicts } = preview;
  const datesId = useId();
  const [showDates, setShowDates] = useState(false);
  const visibleDates = showDates ? dates : dates.slice(0, 5);
  const repeatDescription = formatRepeatDescription(
    form.repeat,
    form.startLocal,
    form.allDay ? undefined : form.startLocal?.slice(11, 16),
    form.allDay ? undefined : form.endLocal?.slice(11, 16)
  );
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
  const hasMessage = Boolean(form.description || form.agenda || form.programme);
  const hasAttachments = form.attachments.length > 0;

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
          {conflicts.map((conflict) => (
            <Alert severity="error" key={conflict}>
              {conflict}
            </Alert>
          ))}
          {warnings
            .filter((warning) => warning !== unlinkedCalendarWarning)
            .map((warning) => (
              <Alert severity="warning" key={warning}>
                {warning}
              </Alert>
            ))}
          <DetailSection {...scheduleSections.basic}>
            <DetailGrid desktopColumns={3} desktopMinWidth={480}>
              <DetailField label="Type" value={form.kind} labelAppearance="standard" />
              <DetailField label="Title" value={form.title} labelAppearance="standard" />
              <DetailField
                label={`${form.kind} type`}
                value={categoryName || (form.category ? 'Saved type' : undefined)}
                labelAppearance="standard"
              />
            </DetailGrid>
          </DetailSection>

          <DetailSection {...scheduleSections.audience}>
            <DetailGrid desktopColumns={2}>
              <DetailField
                label="Invitees"
                value={`${recipients} ${inviteeLabel}`}
                labelAppearance="standard"
              />
              {form.kind === 'Meeting' && (
                <DetailField
                  label="Attendance"
                  value={`${required} required · ${optional} optional`}
                  labelAppearance="standard"
                />
              )}
            </DetailGrid>
          </DetailSection>

          {dates.length > 0 && (
            <DetailSection {...scheduleSections.time}>
              <DetailGrid desktopColumns={2}>
                <DetailField
                  label="Occurrences"
                  labelAppearance="standard"
                  value={
                    occurrenceCount === null
                      ? 'Open-ended series'
                      : `${occurrenceCount} ${occurrenceLabel}`
                  }
                />
                <DetailField label="Time zone" labelAppearance="standard" value={form.timeZone} />
              </DetailGrid>
              {repeatDescription && (
                <Typography variant="body2" color="text.primary" sx={{ fontWeight: 600 }}>
                  {repeatDescription}
                </Typography>
              )}
              {(dates.length > visibleDates.length || truncated || occurrenceCount === null) && (
                <Typography variant="body2" color="text.secondary">
                  {occurrenceCount !== null
                    ? `Showing the first ${visibleDates.length} of ${occurrenceCount} occurrences.`
                    : `Showing the first ${visibleDates.length} occurrences.`}
                </Typography>
              )}
              {dates.length > 5 && (
                <Button
                  size="small"
                  color="inherit"
                  variant="outlined"
                  aria-expanded={showDates}
                  aria-controls={datesId}
                  disabled={saving}
                  onClick={() => setShowDates((current) => !current)}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {showDates ? 'Show fewer dates' : `Show all ${dates.length} listed dates`}
                </Button>
              )}
              <Table
                id={datesId}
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
                  {visibleDates.map((item) => {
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

          {(hasMessage || hasAttachments) && (
            <DetailSection {...scheduleSections.details}>
              <DetailGrid desktopColumns={2} desktopMinWidth={440}>
                {hasMessage && (
                  <DetailField
                    label={
                      form.kind === 'Meeting'
                        ? 'Description and agenda'
                        : 'Description and programme'
                    }
                    labelAppearance="standard"
                    value={<ScheduleMessageContent form={form} />}
                    fullWidth={!hasAttachments}
                  />
                )}
                {hasAttachments && (
                  <DetailField
                    label="Attachments"
                    value={form.attachments.map((file) => file.name).join(', ')}
                    labelAppearance="standard"
                    fullWidth={!hasMessage}
                  />
                )}
              </DetailGrid>
            </DetailSection>
          )}

          <DetailSection {...scheduleSections.location}>
            <DetailGrid desktopColumns={2}>
              <DetailField
                label="Location mode"
                value={displayLocationMode[form.locationMode]}
                labelAppearance="standard"
              />
              {form.locationMode !== 'Online' && (
                <DetailField label="Venue" value={form.venue} labelAppearance="standard" />
              )}
              {form.locationMode !== 'InPerson' && form.joinLink && (
                <DetailField
                  label="Online join link"
                  value={form.joinLink}
                  fullWidth
                  labelAppearance="standard"
                />
              )}
            </DetailGrid>
          </DetailSection>

          <DetailSection {...scheduleSections.channels}>
            <DetailField
              label="Delivery channels"
              labelAppearance="standard"
              value={
                form.channels.length
                  ? form.channels.map(channelLabel).join(', ')
                  : 'Calendar entry only'
              }
            />
          </DetailSection>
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
