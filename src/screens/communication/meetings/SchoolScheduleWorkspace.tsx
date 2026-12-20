'use client';

import type { RootState } from 'src/redux/store';
import type { ComponentProps } from 'react';
import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import type {
  ScheduleScope,
  ScheduleDetail,
  ScheduleState,
} from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import { useEffect, useId, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetYearByIdQuery } from 'src/redux/year/yearApi';
import { shikshaMitraToast } from 'src/components/toast';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  DetailField as SharedDetailField,
  DetailGrid,
  DetailSection,
} from 'src/components/detail-view';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { communicationPaths } from 'src/constants/comminication-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  useGetSchoolScheduleQuery,
  useGetScheduleDeliverySummaryQuery,
  useLazyGetSchoolScheduleQuery,
  useCancelSchoolScheduleMutation,
  useGetScheduleManageAccessQuery,
  useGetScheduleCategoriesQuery,
} from 'src/redux/communication/schoolScheduleApi';
import {
  Box,
  Paper,
  Link,
  Alert,
  Stack,
  Drawer,
  Button,
  DialogActions,
  IconButton,
  Typography,
  Skeleton,
} from '@mui/material';

import {
  ANNOUNCEMENT_TIME_ZONE,
  getAnnouncementAcademicYearBounds,
} from '../announcement/announcementDateTime';
import { CommunicationCreateButton } from '../components/CommunicationListControls';
import SchoolScheduleForm, { scheduleError, formatScheduleDate } from './SchoolScheduleForm';
import EventPhotosDialog from './EventPhotosDialog';
import ScheduleAttachments, { isSchedulePhoto } from './ScheduleAttachments';
import ScheduleMessageContent from './ScheduleMessageContent';
import { formatRepeatDescription } from './ScheduleRepeatFields';
import SchoolScheduleTable from './SchoolScheduleTable';
import {
  displayLocationMode,
  scheduleSections,
  scheduleStatusColors,
} from './schedulePresentation';

import type { ScheduleViewMode } from './SchoolScheduleTable';
import type { ScheduleActionItem, ScheduleRowAction } from './scheduleActions';

type Selection = { id: string; occurrenceKey?: string };
type RecordActionView = {
  item: ScheduleActionItem;
  action: ScheduleRowAction;
  occurrenceKey?: string;
  detail?: ScheduleDetail;
  error?: string;
};

function ScheduleLoadError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {error}
    </Alert>
  );
}

function ScheduleEditPending({
  item,
  error,
  onRetry,
  onClose,
}: {
  item: ScheduleActionItem;
  error?: string;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderRadius: 2,
      }}
    >
      <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
        <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
          {error ? (
            <ScheduleLoadError error={error} onRetry={onRetry} />
          ) : (
            <Stack role="status" aria-label="Loading schedule for editing" aria-busy spacing={2}>
              {[4, 3, 4, 2].map((fields, index) => (
                <Paper
                  key={index}
                  variant="outlined"
                  sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}
                >
                  <Stack spacing={2}>
                    <Skeleton variant="rounded" width={160} height={28} />
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                        gap: 2,
                      }}
                    >
                      {Array.from({ length: fields }, (_, field) => (
                        <Skeleton key={field} variant="rounded" height={38} />
                      ))}
                    </Box>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </Stack>
      </Scrollbar>
      <Stack
        direction="row"
        gap={1.5}
        justifyContent="flex-end"
        flexWrap="wrap"
        sx={{
          flexShrink: 0,
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
        >
          Cancel
        </Button>
        {item.state === 'Draft' && (
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            disabled
          >
            Save draft
          </Button>
        )}
        <Button
          size="small"
          color="inherit"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.calendar} />}
          disabled
        >
          {item.state === 'Draft' ? 'Review & schedule' : 'Review changes'}
        </Button>
      </Stack>
    </Paper>
  );
}

function isRecurringSchedule(detail: ScheduleDetail) {
  return Boolean(detail.form.repeat || detail.seriesForm?.repeat || detail.dates.length > 1);
}

function DetailField(props: ComponentProps<typeof SharedDetailField>) {
  return <SharedDetailField {...props} labelAppearance="standard" />;
}

function displayOccurrenceDate(date: string, timeZone: string, allDay: boolean, end = false) {
  if (!allDay) return formatScheduleDate(date, timeZone);
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone }).format(
    new Date(Date.parse(date) - (end ? 1 : 0))
  );
}

function formatLocalScheduleDate(value?: string, includeTime = false) {
  if (!value) return undefined;
  const instant = new Date(`${value.slice(0, 10)}T${value.slice(11, 16) || '00:00'}:00Z`);
  if (Number.isNaN(instant.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(includeTime && { timeStyle: 'short' }),
    timeZone: 'UTC',
  }).format(instant);
}

function formatLocalScheduleTime(value?: string) {
  if (!value?.includes('T')) return undefined;
  const instant = new Date(`${value.slice(0, 16)}:00Z`);
  return Number.isNaN(instant.getTime())
    ? undefined
    : new Intl.DateTimeFormat(undefined, {
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(instant);
}

function ScheduleDetailsSkeleton() {
  return (
    <Stack
      role="status"
      aria-label="Loading schedule details"
      spacing={2}
      sx={{ p: { xs: 1.5, sm: 2 } }}
    >
      {[3, 4, 3, 2].map((fields, index) => (
        <Paper key={index} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Stack spacing={2}>
            <Skeleton variant="rounded" width={145} height={28} />
            <DetailGrid>
              {Array.from({ length: fields }, (_, i) => (
                <Stack spacing={0.5} key={i}>
                  <Skeleton width="45%" />
                  <Skeleton width="70%" height={24} />
                </Stack>
              ))}
            </DetailGrid>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function ScheduleDetails({
  detail,
  select,
  academicYear,
}: {
  detail: ScheduleDetail;
  select?: (value: Selection) => void;
  academicYear?: string;
}) {
  const { form, occurrence } = detail;
  const deliverySummary = useGetScheduleDeliverySummaryQuery(
    detail.canManage ? form.id : skipToken
  );
  const resourceFiles = detail.resourceFiles ?? [];
  const eventPhotos = form.kind === 'Event' ? resourceFiles.filter(isSchedulePhoto) : [];
  const attachments = [
    ...(form.attachments ?? []),
    ...(form.kind === 'Event'
      ? resourceFiles.filter((file) => !isSchedulePhoto(file))
      : resourceFiles),
  ];
  const recurring = isRecurringSchedule(detail);
  const series = detail.seriesForm ?? form;
  const repeatDescription = formatRepeatDescription(
    series.repeat,
    series.startLocal,
    series.allDay ? undefined : series.startLocal?.slice(11, 16),
    series.allDay ? undefined : series.endLocal?.slice(11, 16)
  );
  const categories = useGetScheduleCategoriesQuery(
    detail.canManage && form.kind && form.category
      ? { academicYearId: form.academicYearId, kind: form.kind }
      : skipToken
  );
  const categoryName = categories.currentData?.find(
    (category) => category.id === form.category
  )?.name;
  const canSelectOccurrence = Boolean(select && detail.dates.length > 1);
  const timedMeeting = form.kind === 'Meeting' && !form.allDay;
  const meetingDate = occurrence
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: form.timeZone }).format(
        new Date(occurrence.start)
      )
    : formatLocalScheduleDate(form.startLocal);
  const startTime = occurrence
    ? new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: form.timeZone }).format(
        new Date(occurrence.start)
      )
    : formatLocalScheduleTime(form.startLocal);
  const endTime = occurrence
    ? new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: form.timeZone }).format(
        new Date(occurrence.end)
      )
    : formatLocalScheduleTime(form.endLocal);
  return (
    <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
      <Stack spacing={2} sx={{ p: { xs: 1.5, sm: 2 } }}>
        <DetailSection {...scheduleSections.basic}>
          <DetailGrid>
            <DetailField label="Type" value={form.kind} />
            {detail.canManage && form.category && (
              <DetailField
                label={`${form.kind} type`}
                value={
                  categories.isFetching && !categories.currentData ? (
                    <Skeleton width={100} />
                  ) : (
                    (categoryName ?? 'Saved type')
                  )
                }
              />
            )}
            {academicYear && <DetailField label="Academic year" value={academicYear} />}
          </DetailGrid>
        </DetailSection>
        {detail.canManage &&
          (form.audienceMode || form.people.length > 0 || detail.state !== 'Draft') && (
            <DetailSection {...scheduleSections.audience}>
              <DetailGrid>
                {form.audienceMode && (
                  <DetailField
                    label="Audience mode"
                    value={form.audienceMode === 'AutoGroup' ? 'Auto Group' : 'Custom Group'}
                  />
                )}
                {form.audienceMode === 'AutoGroup' && Boolean(form.autoGroup?.roles.length) && (
                  <DetailField label="Recipients" value={form.autoGroup?.roles.join(', ')} />
                )}
                {form.audienceMode === 'CustomGroup' && form.groupIds.length > 0 && (
                  <DetailField label="Saved groups" value={form.groupIds.length} />
                )}
                {form.people.length > 0 && (
                  <DetailField label="Individual invitees" value={form.people.length} />
                )}
                {detail.state !== 'Draft' && (
                  <>
                    <DetailField label="Invitees" value={detail.invitees} />
                    {form.responseMode === 'Rsvp' && (
                      <>
                        <DetailField label="Accepted" value={detail.accepted} />
                        <DetailField label="Tentative" value={detail.tentative} />
                        <DetailField label="Declined" value={detail.declined} />
                      </>
                    )}
                    {form.responseMode === 'Registration' && (
                      <DetailField
                        label="Registered attendees and guests"
                        value={detail.registered}
                      />
                    )}
                  </>
                )}
              </DetailGrid>
            </DetailSection>
          )}
        {(occurrence || form.startLocal) && (
          <DetailSection {...scheduleSections.time}>
            {repeatDescription && (
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, textAlign: { xs: 'left', sm: 'center' } }}
              >
                {repeatDescription}
              </Typography>
            )}
            <DetailGrid
              desktopColumns={canSelectOccurrence || timedMeeting ? 3 : 2}
              desktopMinWidth={680}
            >
              {canSelectOccurrence && select && (
                <CustomSelect
                  label="Occurrence"
                  size="small"
                  fullWidth
                  options={detail.dates.map((date) => ({
                    value: date.key,
                    label: displayOccurrenceDate(
                      date.start,
                      form.timeZone,
                      form.allDay || timedMeeting
                    ),
                  }))}
                  value={
                    detail.dates.some((date) => date.key === occurrence?.key)
                      ? (occurrence?.key ?? '')
                      : ''
                  }
                  onChange={(value) => select({ id: form.id, occurrenceKey: String(value) })}
                />
              )}
              {timedMeeting ? (
                <>
                  {!canSelectOccurrence && <DetailField label="Meeting date" value={meetingDate} />}
                  <DetailField label="Start time" value={startTime} />
                  <DetailField label="End time" value={endTime} />
                </>
              ) : (
                <>
                  <DetailField
                    label={form.allDay ? 'Start date' : 'Start date and time'}
                    value={
                      occurrence
                        ? displayOccurrenceDate(occurrence.start, form.timeZone, form.allDay)
                        : formatLocalScheduleDate(form.startLocal, !form.allDay)
                    }
                  />
                  <DetailField
                    label={form.allDay ? 'End date' : 'End date and time'}
                    value={
                      occurrence
                        ? displayOccurrenceDate(occurrence.end, form.timeZone, form.allDay, true)
                        : formatLocalScheduleDate(form.endLocal, !form.allDay)
                    }
                  />
                </>
              )}
            </DetailGrid>
            {!repeatDescription && recurring && (
              <Typography variant="body2" color="text.secondary">
                Repeating schedule
              </Typography>
            )}
            {form.allDay && (
              <Typography variant="body2" color="text.secondary">
                All day
              </Typography>
            )}
          </DetailSection>
        )}
        {(form.description || form.agenda || form.programme || attachments.length > 0) && (
          <DetailSection {...scheduleSections.details}>
            {(form.description || form.agenda || form.programme) && (
              <DetailField
                label={
                  form.kind === 'Meeting' ? 'Description and agenda' : 'Description and programme'
                }
                value={<ScheduleMessageContent form={form} />}
              />
            )}
            {attachments.length > 0 && (
              <Stack spacing={1}>
                <Typography variant="caption" color="text.secondary">
                  Attachments
                </Typography>
                <ScheduleAttachments
                  id={form.id}
                  academicYearId={form.academicYearId}
                  occurrenceKey={occurrence?.key}
                  attachments={attachments}
                />
              </Stack>
            )}
          </DetailSection>
        )}
        <DetailSection {...scheduleSections.location}>
          <DetailGrid>
            <DetailField label="Location mode" value={displayLocationMode[form.locationMode]} />
            {form.venue && <DetailField label="Venue" value={form.venue} />}
            {form.joinLink &&
              detail.state !== 'Cancelled' &&
              /^https:\/\//i.test(form.joinLink) && (
                <DetailField
                  label="Online join link"
                  value={
                    <Link href={form.joinLink} target="_blank" rel="noopener noreferrer">
                      Join online
                    </Link>
                  }
                />
              )}
          </DetailGrid>
        </DetailSection>
        {detail.canManage && (
          <DetailSection {...scheduleSections.channels}>
            <DetailField
              label="Delivery channels"
              value={
                form.channels.length
                  ? form.channels.map(channelLabel).join(', ')
                  : 'Calendar entry only'
              }
            />
          </DetailSection>
        )}
        {detail.canManage && (
          <DetailSection
            title="Delivery and Receipts"
            icon={scheduleSections.channels.icon}
            helpText="Delivery totals are grouped by channel. Read and acknowledgement receipts are counted from the in-app inbox."
          >
            {deliverySummary.isError ? (
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body2" color="text.secondary">
                  Receipt counts are unavailable.
                </Typography>
                <Button size="small" onClick={() => deliverySummary.refetch()}>
                  Retry
                </Button>
              </Stack>
            ) : (
              <Stack spacing={2}>
                <DetailField
                  label="Total recipients"
                  value={deliverySummary.isFetching ? <Skeleton width={28} /> : deliverySummary.currentData?.recipientCount ?? 0}
                />
                {form.channels.length ? (
                  <DetailGrid>
                    {form.channels.map((channel) => {
                      const counts = deliverySummary.currentData?.channelDeliveryCounts.find(
                        (row) => row.channel === channel
                      );
                      return (
                        <Paper key={channel} variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
                          <Typography variant="subtitle2" sx={{ mb: 1 }}>
                            {channelLabel(channel)}
                          </Typography>
                          <DetailGrid>
                            <DetailField label="Sent" value={deliverySummary.isFetching ? <Skeleton width={28} /> : counts?.sentCount ?? 0} />
                            <DetailField label="Failed" value={deliverySummary.isFetching ? <Skeleton width={28} /> : counts?.failedCount ?? 0} />
                            <DetailField label="Queued" value={deliverySummary.isFetching ? <Skeleton width={28} /> : counts?.queuedCount ?? 0} />
                            {channel === CommunicationChannelType.InApp && <>
                              <DetailField label="Read" value={deliverySummary.isFetching ? <Skeleton width={28} /> : deliverySummary.currentData?.readCount ?? 0} />
                              <DetailField label="Acknowledged" value={deliverySummary.isFetching ? <Skeleton width={28} /> : deliverySummary.currentData?.acknowledgedCount ?? 0} />
                            </>}
                          </DetailGrid>
                        </Paper>
                      );
                    })}
                  </DetailGrid>
                ) : (
                  <Typography variant="body2" color="text.secondary">No delivery channels selected.</Typography>
                )}
              </Stack>
            )}
          </DetailSection>
        )}
        {detail.myResponse && (
          <DetailSection
            title="Response"
            icon={GlobalIcons.calendar}
            helpText="Shows your saved response for this occurrence."
          >
            <DetailField label="Your response" value={detail.myResponse} />
          </DetailSection>
        )}
        {eventPhotos.length > 0 && (
          <DetailSection {...scheduleSections.photos}>
            <ScheduleAttachments
              id={form.id}
              academicYearId={form.academicYearId}
              occurrenceKey={occurrence?.key}
              attachments={eventPhotos}
            />
          </DetailSection>
        )}
      </Stack>
    </Scrollbar>
  );
}

function ScheduleCancellationDialog({
  item,
  detail,
  loadError,
  onRetry,
  onClose,
  onCancelled,
}: {
  item: ScheduleActionItem;
  detail?: ScheduleDetail;
  loadError?: string;
  onRetry: () => void;
  onClose: () => void;
  onCancelled: (scope: ScheduleScope) => void;
}) {
  const form = detail?.form;
  const isDraft = (detail?.state ?? item.state) === 'Draft';
  const recurring = !isDraft && (detail ? isRecurringSchedule(detail) : item.recurring);
  const [selectedScope, setScope] = useState<ScheduleScope>();
  const scope = selectedScope ?? (recurring ? 'Occurrence' : 'Series');
  const upcoming = (detail?.dates ?? []).filter((date) => new Date(date.start) > new Date());
  if (
    detail?.occurrence &&
    new Date(detail.occurrence.start) > new Date() &&
    !upcoming.some((date) => date.key === detail.occurrence?.key)
  ) {
    upcoming.unshift(detail.occurrence);
  }
  const [selectedOccurrenceKey, setOccurrenceKey] = useState<string>();
  const occurrenceKey =
    selectedOccurrenceKey ??
    upcoming.find((date) => date.key === detail?.occurrence?.key)?.key ??
    upcoming[0]?.key ??
    '';
  const [error, setError] = useState('');
  const [cancel, cancellation] = useCancelSchoolScheduleMutation();
  const busy = cancellation.isLoading;
  const needsOccurrence = scope !== 'Series';
  const deleteSchedule = async () => {
    if (busy || !form?.version || (needsOccurrence && !occurrenceKey)) return;
    setError('');
    try {
      await cancel({
        id: form.id,
        version: form.version,
        scope,
        occurrenceKey: needsOccurrence ? occurrenceKey : undefined,
      }).unwrap();
      shikshaMitraToast.success({
        message: isDraft ? 'Draft cancelled' : 'Cancellation saved',
      });
      onCancelled(scope);
      onClose();
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };

  return (
    <CustomDialog
      open
      maxWidth="xs"
      title={isDraft ? 'Delete Draft?' : 'Cancel Schedule?'}
      titleIcon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
      handleClose={onClose}
      closeButtonLabel="Close delete dialog"
      disableClose={busy}
      guardUnsavedChanges={false}
      hasForm={false}
    >
      <DialogScrollContent>
        <FormSectionCard
          title={isDraft ? 'Draft Details' : 'Cancellation Details'}
          icon={GlobalIcons.notebook}
          descriptionTooltip={
            isDraft
              ? 'Review the draft before deleting it.'
              : 'Review the schedule and choose which occurrences to cancel when it repeats.'
          }
        >
          {loadError ? (
            <ScheduleLoadError error={loadError} onRetry={onRetry} />
          ) : !form ? (
            <Stack role="status" aria-label="Loading schedule for deletion" aria-busy spacing={2}>
              <Skeleton variant="text" width="65%" height={24} />
              {recurring && (
                <>
                  <Skeleton variant="rounded" height={38} />
                  <Skeleton variant="rounded" height={38} />
                </>
              )}
            </Stack>
          ) : (
            <>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {form.title}
              </Typography>
                    {recurring && (
                <CustomSelect
                  fullWidth
                  size="small"
                  label="Apply to"
                  value={scope}
                  disabled={busy}
                  options={[
                    { value: 'Occurrence', label: 'This occurrence' },
                    { value: 'Following', label: 'This and following' },
                    { value: 'Series', label: 'Entire series' },
                  ]}
                  onChange={(value) => setScope(value as ScheduleScope)}
                />
              )}
              {recurring && needsOccurrence && (
                <CustomSelect
                  fullWidth
                  size="small"
                  label="Occurrence"
                  disabled={busy}
                  value={occurrenceKey}
                  options={upcoming.map((date) => ({
                    value: date.key,
                    label: displayOccurrenceDate(date.start, form.timeZone, form.allDay),
                  }))}
                  onChange={(value) => setOccurrenceKey(String(value))}
                />
              )}
              {recurring && scope !== 'Occurrence' && (
                <Typography variant="body2">
                  This applies to upcoming occurrences in the selected scope.
                </Typography>
              )}
            </>
          )}
        </FormSectionCard>
      </DialogScrollContent>
      <DialogActions>
        <Button
          type="button"
          size="small"
          color="inherit"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={busy}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="small"
          color="error"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.delete} />}
          loading={busy}
          loadingPosition="start"
          disabled={!form?.version || (needsOccurrence && !occurrenceKey)}
          onClick={deleteSchedule}
        >
          {busy ? 'Deleting…' : 'Delete'}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

export default function SchoolScheduleWorkspace({
  initialStatus = 'Draft',
}: {
  initialStatus?: ScheduleState;
}) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const drawerTitleId = useId();
  const [selection, setSelection] = useState<Selection>();
  const [creating, setCreating] = useState(false);
  const [viewMode, setViewMode] = useState<ScheduleViewMode>('list');
  const [statusFilter, setStatusFilter] = useState<{ yearId?: string; status: ScheduleState }>();
  const status =
    statusFilter && statusFilter.yearId === currentYear?.id ? statusFilter.status : initialStatus;
  const changeStatus = (next: ScheduleState) =>
    setStatusFilter({ yearId: currentYear?.id, status: next });
  const [recordAction, setRecordAction] = useState<RecordActionView>();
  const editing = recordAction?.action === 'edit' ? recordAction : undefined;
  const existing = editing?.detail;
  const formOpen = creating || Boolean(editing);
  const formReady = creating || Boolean(existing);
  const [loadDetail] = useLazyGetSchoolScheduleQuery();
  const formBack = useRef<() => void>(null);
  const [academicFilter, setAcademicFilter] = useState<{
    yearId?: string;
    scope: CommunicationAcademicScope;
  }>({ scope: {} });
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('scheduleId');
    const occurrenceKey = params.get('occurrence');
    if (id && /^[0-9a-f-]{36}$/i.test(id))
      setSelection({ id, occurrenceKey: occurrenceKey ?? undefined });
  }, []);
  const formYearId = existing?.form.academicYearId ?? currentYear?.id;
  const globalFormYear = formYearId === currentYear?.id ? currentYear : undefined;
  const globalYearBounds = getAnnouncementAcademicYearBounds(globalFormYear);
  const calendarYearBounds = getAnnouncementAcademicYearBounds(currentYear);
  const schoolToday = dayjs().tz(ANNOUNCEMENT_TIME_ZONE);
  const calendarInitialDate = calendarYearBounds
    ? schoolToday.isBefore(calendarYearBounds.start, 'day')
      ? calendarYearBounds.start.format('YYYY-MM-DD')
      : schoolToday.isAfter(calendarYearBounds.end, 'day')
        ? calendarYearBounds.end.format('YYYY-MM-DD')
        : undefined
    : undefined;
  const { currentData: savedFormYear, isFetching: isFormYearLoading } = useGetYearByIdQuery(
    formReady && formYearId && !globalYearBounds ? formYearId : skipToken
  );
  const formYearBounds = globalYearBounds ?? getAnnouncementAcademicYearBounds(savedFormYear);
  const access = useGetScheduleManageAccessQuery(currentYear?.id ?? skipToken);
  const selected = useGetSchoolScheduleQuery(selection ?? skipToken);
  const detail = selected.currentData;
  const closeDetails = () => setSelection(undefined);
  const closeRecordAction = () => setRecordAction(undefined);
  const closeForm = () => {
    setCreating(false);
    if (editing) closeRecordAction();
  };
  const loadRecordAction = async (request: RecordActionView) => {
    setRecordAction(request);
    const { item, action } = request;
    try {
      const record = await loadDetail({
        id: item.id,
        occurrenceKey: request.occurrenceKey ?? (action === 'photos' ? item.date?.key : undefined),
      }).unwrap();
      const available =
        action === 'photos'
          ? record.form.kind === 'Event' && record.state === 'Completed' && record.occurrence
          : record.state === 'Draft' || record.state === 'Scheduled';
      if (!record.canManage || !available) {
        throw new Error('This action is no longer available for the schedule.');
      }
      setRecordAction((current) =>
        current === request ? { ...request, detail: record } : current
      );
    } catch (failure) {
      const error = scheduleError(failure);
      if (action === 'photos') {
        shikshaMitraToast.error({ message: error });
      }
      setRecordAction((current) => {
        if (current !== request) return current;
        return action === 'photos' ? undefined : { ...request, error };
      });
    }
  };
  const openRecordAction = (
    item: ScheduleActionItem,
    action: ScheduleRowAction,
    occurrenceKey?: string
  ) => {
    if (!recordAction) {
      setSelection(undefined);
      void loadRecordAction({ item, action, occurrenceKey });
    }
  };
  const retryRecordAction = () => {
    if (recordAction) {
      const { item, action, occurrenceKey } = recordAction;
      void loadRecordAction({ item, action, occurrenceKey });
    }
  };
  const title = editing
    ? `Edit ${existing?.form.kind ?? editing.item.kind}`
    : creating
      ? 'Add Event & Meeting'
      : 'Meetings & Events';
  const create = () => setCreating(true);
  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={title}
        isBack={formOpen}
        onBack={() => {
          if (editing && !existing) closeForm();
          else formBack.current?.();
        }}
        action={
          !formOpen && access.isFetching && !access.currentData ? (
            <Skeleton
              role="status"
              aria-label="Loading schedule actions"
              variant="rounded"
              width={150}
              height={30}
            />
          ) : !formOpen && access.currentData?.canManage ? (
            <CommunicationCreateButton label="Meeting/Event" onClick={create} />
          ) : undefined
        }
        description={
          formOpen
            ? 'Set the schedule, audience, and delivery channels.'
            : 'Review meetings and events for this academic year.'
        }
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Meetings & Events' },
        ]}
        sx={{ px: 1, flexShrink: 0 }}
      />
      {editing && !existing && (
        <ScheduleEditPending
          item={editing.item}
          error={editing.error}
          onRetry={retryRecordAction}
          onClose={closeForm}
        />
      )}
      {formReady && formYearId ? (
        <CompactHeaderHelpContext.Provider value>
          <SchoolScheduleForm
            key={`${formYearId}:${existing?.form.id ?? 'new'}`}
            backRef={formBack}
            yearId={formYearId}
            yearLabel={globalFormYear?.name ?? savedFormYear?.name}
            isYearLoading={isFormYearLoading}
            dateRange={
              formYearBounds
                ? {
                    minDate: formYearBounds.start.format('YYYY-MM-DD'),
                    maxDate: formYearBounds.end.format('YYYY-MM-DD'),
                  }
                : undefined
            }
            existing={existing}
            onClose={closeForm}
            onSaved={(saved) => {
              closeForm();
              setSelection(undefined);
              if (viewMode === 'list') changeStatus(saved.state);
              shikshaMitraToast.success({
                message: saved.state === 'Draft' ? 'Draft saved' : 'Schedule saved',
              });
            }}
          />
        </CompactHeaderHelpContext.Provider>
      ) : null}
      <Box sx={{ display: formOpen ? 'none' : 'flex', flex: 1, minHeight: 0, minWidth: 0 }}>
        <SchoolScheduleTable
          key={currentYear?.id}
          academicYearId={currentYear?.id}
          status={status}
          initialStatus={initialStatus}
          onStatusChange={changeStatus}
          viewMode={viewMode}
          onViewChange={setViewMode}
          calendarInitialDate={calendarInitialDate}
          canManage={Boolean(access.currentData?.canManage)}
          scope={academicFilter.yearId === currentYear?.id ? academicFilter.scope : {}}
          onScopeChange={(scope) => setAcademicFilter({ yearId: currentYear?.id, scope })}
          onCreate={create}
          onOpen={(id, occurrenceKey) => setSelection({ id, occurrenceKey })}
          onRecordAction={openRecordAction}
          loadingPhotoId={
            recordAction?.action === 'photos' && !recordAction.detail
              ? recordAction.item.id
              : undefined
          }
        />
      </Box>
      {selection && !formOpen && (
        <Drawer
          anchor="right"
          open
          onClose={closeDetails}
          slotProps={{
            paper: {
              role: 'dialog',
              'aria-modal': true,
              'aria-labelledby': drawerTitleId,
              sx: { width: { xs: '100%', sm: 'min(760px, 92vw)' }, maxWidth: '100%' },
            },
          }}
        >
          <CompactHeaderHelpContext.Provider value>
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
            >
              <Stack
                direction="row"
                alignItems="center"
                gap={0.5}
                flexWrap="wrap"
                sx={{ flex: 1, minWidth: 0 }}
              >
                <Typography
                  id={drawerTitleId}
                  component="h2"
                  variant="h6"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {detail?.form.title || 'Schedule Details'}
                </Typography>
                {detail && <Label color={scheduleStatusColors[detail.state]}>{detail.state}</Label>}
                <InfoTooltipIcon
                  compact
                  nearIcon
                  label="Schedule details information"
                  title="Review the saved schedule and choose an occurrence to see its details."
                />
              </Stack>
              <IconButton size="small" aria-label="Close schedule details" onClick={closeDetails}>
                <Iconify icon={GlobalIcons.cancel} width={20} />
              </IconButton>
            </Stack>
            {selected.isError ? (
              <Alert
                severity="error"
                sx={{ m: 2 }}
                action={
                  <Button color="inherit" size="small" onClick={() => selected.refetch()}>
                    Retry
                  </Button>
                }
              >
                {scheduleError(selected.error)}
              </Alert>
            ) : detail ? (
              <ScheduleDetails
                key={`${selection.id}-${selection.occurrenceKey ?? ''}`}
                detail={detail}
                select={setSelection}
                academicYear={
                  detail.form.academicYearId === currentYear?.id ? currentYear.name : undefined
                }
              />
            ) : (
              <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
                <ScheduleDetailsSkeleton />
              </Scrollbar>
            )}
          </CompactHeaderHelpContext.Provider>
        </Drawer>
      )}
      {recordAction?.action === 'cancel' && (
        <ScheduleCancellationDialog
          item={recordAction.item}
          detail={recordAction.detail}
          loadError={recordAction.error}
          onRetry={retryRecordAction}
          onClose={closeRecordAction}
          onCancelled={(cancelScope) => {
            if (cancelScope === 'Series' && viewMode === 'list') changeStatus('Cancelled');
          }}
        />
      )}
      {recordAction?.action === 'photos' && recordAction.detail && (
        <EventPhotosDialog detail={recordAction.detail} onClose={closeRecordAction} />
      )}
    </Box>
  );
}
