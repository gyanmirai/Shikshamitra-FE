'use client';

import type { RootState } from 'src/redux/store';
import type { ComponentProps } from 'react';
import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';
import type {
  ScheduleScope,
  ScheduleDetail,
  ScheduleState,
} from 'src/redux/communication/schoolScheduleApi';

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
  useLazyGetSchoolScheduleQuery,
  useCancelSchoolScheduleMutation,
  useGetScheduleManageAccessQuery,
  useRespondToSchoolScheduleMutation,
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
  Checkbox,
  TextField,
  Typography,
  Skeleton,
  FormControlLabel,
} from '@mui/material';

import { getAnnouncementAcademicYearBounds } from '../announcement/announcementDateTime';
import { CommunicationCreateButton } from '../components/CommunicationListControls';
import SchoolScheduleForm, { scheduleError, formatScheduleDate } from './SchoolScheduleForm';
import EventPhotosDialog from './EventPhotosDialog';
import ScheduleAttachments, { isSchedulePhoto } from './ScheduleAttachments';
import { scheduleMessageHtml } from './scheduleMessage';
import SchoolScheduleTable from './SchoolScheduleTable';
import {
  displayLocationMode,
  scheduleSections,
  scheduleStatusColors,
} from './schedulePresentation';

import type { ScheduleRowAction } from './SchoolScheduleTable';

type Selection = { id: string; occurrenceKey?: string };
type FormView = { existing?: ScheduleDetail };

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

function ScheduleDetailsSkeleton() {
  return (
    <Stack
      role="status"
      aria-label="Loading schedule details"
      spacing={2}
      sx={{ p: { xs: 1.5, sm: 2 } }}
    >
      <Skeleton variant="text" width="40%" height={32} />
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
  const [error, setError] = useState('');
  const [entireSeries, setEntireSeries] = useState(false);
  const [guests, setGuests] = useState(0);
  const [respond, respondState] = useRespondToSchoolScheduleMutation();
  const pendingResponse = respondState.isLoading ? respondState.originalArgs?.response : undefined;
  const resourceFiles = detail.resourceFiles ?? [];
  const eventPhotos = form.kind === 'Event' ? resourceFiles.filter(isSchedulePhoto) : [];
  const attachments = [
    ...(form.attachments ?? []),
    ...(form.kind === 'Event' ? resourceFiles.filter((file) => !isSchedulePhoto(file)) : resourceFiles),
  ];
  const recurring = isRecurringSchedule(detail);
  const updateResponse = async (response: string) => {
    if (!occurrence || respondState.isLoading) return;
    setError('');
    try {
      await respond({
        id: form.id,
        occurrenceKey: occurrence.key,
        response,
        guests: response === 'Registered' ? guests : 0,
        entireSeries,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Response saved' });
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };
  return (
    <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
      <Stack spacing={2} sx={{ p: { xs: 1.5, sm: 2 } }}>
        {error && <Alert severity="error">{error}</Alert>}
        <DetailSection {...scheduleSections.basic} title="Basic Information">
          <DetailGrid>
            <DetailField label="Type" value={form.kind} />
            {academicYear && <DetailField label="Academic year" value={academicYear} />}
            {detail.canManage && detail.state !== 'Draft' && (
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
                  <DetailField label="Registered attendees and guests" value={detail.registered} />
                )}
              </>
            )}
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
            {detail.canManage && (
              <DetailField
                label="Delivery channels"
                value={
                  form.channels.length
                    ? form.channels.map(channelLabel).join(', ')
                    : 'Calendar entry only'
                }
              />
            )}
          </DetailGrid>
        </DetailSection>
        {(form.description || form.agenda || form.programme) && (
          <DetailSection {...scheduleSections.details} title="Message">
            <DetailGrid>
              <DetailField
                label={
                  form.kind === 'Meeting' ? 'Description and agenda' : 'Description and programme'
                }
                value={
                  <Box
                    sx={{ overflowWrap: 'anywhere', '& p': { my: 0.5 } }}
                    dangerouslySetInnerHTML={{ __html: scheduleMessageHtml(form) }}
                  />
                }
                fullWidth
              />
            </DetailGrid>
          </DetailSection>
        )}
        {attachments.length > 0 && (
          <DetailSection {...scheduleSections.attachments}>
            <ScheduleAttachments
              id={form.id}
              academicYearId={form.academicYearId}
              occurrenceKey={occurrence?.key}
              attachments={attachments}
            />
          </DetailSection>
        )}
        {(occurrence || form.startLocal) && (
          <DetailSection {...scheduleSections.time}>
            {select && detail.dates.length > 1 && (
              <CustomSelect
                label="Occurrence"
                size="small"
                fullWidth
                sx={{ maxWidth: { sm: 360 } }}
                options={detail.dates.map((date) => ({
                  value: date.key,
                  label: displayOccurrenceDate(date.start, form.timeZone, form.allDay),
                }))}
                value={
                  detail.dates.some((date) => date.key === occurrence?.key)
                    ? (occurrence?.key ?? '')
                    : ''
                }
                onChange={(value) => select({ id: form.id, occurrenceKey: String(value) })}
              />
            )}
            <DetailGrid desktopColumns={2} desktopMinWidth={680}>
              <DetailField
                label="Start"
                value={
                  occurrence
                    ? displayOccurrenceDate(occurrence.start, form.timeZone, form.allDay)
                    : form.startLocal?.replace('T', ' ')
                }
              />
              <DetailField
                label="End"
                value={
                  occurrence
                    ? displayOccurrenceDate(occurrence.end, form.timeZone, form.allDay, true)
                    : form.endLocal?.replace('T', ' ')
                }
              />
              <DetailField
                label="Schedule"
                value={form.allDay ? 'All day' : recurring ? 'Repeating' : 'One time'}
              />
            </DetailGrid>
          </DetailSection>
        )}
        {detail.canRespond && (
          <DetailSection title="Respond" icon={GlobalIcons.calendar}>
            <Stack spacing={1} alignItems="flex-start">
              {detail.myResponse && (
                <Typography variant="body2">
                  Your response is {detail.myResponse.toLowerCase()}.
                </Typography>
              )}
              {form.responseMode === 'Rsvp' ? (
                <>
                  {recurring && (
                    <FormControlLabel
                      label="Respond to the entire series"
                      control={
                        <Checkbox
                          checked={entireSeries}
                          disabled={respondState.isLoading}
                          onChange={(_, checked) => setEntireSeries(checked)}
                        />
                      }
                    />
                  )}
                  <Stack direction="row" gap={1.5} flexWrap="wrap">
                    {['Accepted', 'Tentative', 'Declined'].map((answer, index) => (
                      <Button
                        key={answer}
                        variant="outlined"
                        color="inherit"
                        size="small"
                        disabled={respondState.isLoading}
                        loading={pendingResponse === answer}
                        onClick={() => updateResponse(answer)}
                      >
                        {['Accept', 'Tentative', 'Decline'][index]}
                      </Button>
                    ))}
                  </Stack>
                </>
              ) : (
                <>
                  {form.collectGuests && (
                    <TextField
                      label="Guests"
                      type="number"
                      size="small"
                      value={guests}
                      disabled={respondState.isLoading}
                      onChange={(event) => setGuests(Number(event.target.value))}
                      slotProps={{ htmlInput: { min: 0, max: form.maximumGuests } }}
                    />
                  )}
                  <Stack direction="row" gap={1.5} flexWrap="wrap">
                    <Button
                      variant="contained"
                      color="inherit"
                      size="small"
                      disabled={respondState.isLoading}
                      loading={pendingResponse === 'Registered'}
                      onClick={() => updateResponse('Registered')}
                    >
                      Register
                    </Button>
                    {detail.myResponse === 'Registered' && (
                      <Button
                        variant="outlined"
                        color="inherit"
                        size="small"
                        disabled={respondState.isLoading}
                        loading={pendingResponse === 'Withdrawn'}
                        onClick={() => updateResponse('Withdrawn')}
                      >
                        Withdraw
                      </Button>
                    )}
                  </Stack>
                </>
              )}
            </Stack>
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
  detail,
  onClose,
  onCancelled,
}: {
  detail: ScheduleDetail;
  onClose: () => void;
  onCancelled: (scope: ScheduleScope) => void;
}) {
  const { form, occurrence } = detail;
  const isDraft = detail.state === 'Draft';
  const recurring = !isDraft && isRecurringSchedule(detail);
  const [scope, setScope] = useState<ScheduleScope>(recurring ? 'Occurrence' : 'Series');
  const upcoming = detail.dates.filter((date) => new Date(date.start) > new Date());
  const [occurrenceKey, setOccurrenceKey] = useState(
    upcoming.find((date) => date.key === occurrence?.key)?.key ?? upcoming[0]?.key ?? ''
  );
  const [error, setError] = useState('');
  const [cancel, cancellation] = useCancelSchoolScheduleMutation();
  const busy = cancellation.isLoading;
  const needsOccurrence = scope !== 'Series';
  const deleteSchedule = async () => {
    if (busy || !form.version || (needsOccurrence && !occurrenceKey)) return;
    setError('');
    try {
      await cancel({
        id: form.id,
        version: form.version,
        scope,
        occurrenceKey: needsOccurrence ? occurrenceKey : undefined,
      }).unwrap();
      shikshaMitraToast.success({
        message: isDraft ? 'Draft deleted' : 'Cancellation saved',
      });
      if (!isDraft) onCancelled(scope);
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
        <Stack spacing={2}>
          <Typography>{form.title}</Typography>
          {error && <Alert severity="error">{error}</Alert>}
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
        </Stack>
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
          disabled={!form.version || (needsOccurrence && !occurrenceKey)}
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
  const [form, setForm] = useState<FormView>();
  const [statusFilter, setStatusFilter] = useState<{ yearId?: string; status: ScheduleState }>();
  const status =
    statusFilter && statusFilter.yearId === currentYear?.id ? statusFilter.status : initialStatus;
  const changeStatus = (next: ScheduleState) =>
    setStatusFilter({ yearId: currentYear?.id, status: next });
  const [cancellationDetail, setCancellationDetail] = useState<ScheduleDetail>();
  const [photoDetail, setPhotoDetail] = useState<ScheduleDetail>();
  const [loadingAction, setLoadingAction] = useState<{ id: string; action: ScheduleRowAction }>();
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
  const formYearId = form?.existing?.form.academicYearId ?? currentYear?.id;
  const globalFormYear = formYearId === currentYear?.id ? currentYear : undefined;
  const globalYearBounds = getAnnouncementAcademicYearBounds(globalFormYear);
  const { currentData: savedFormYear, isFetching: isFormYearLoading } = useGetYearByIdQuery(
    form && formYearId && !globalYearBounds ? formYearId : skipToken
  );
  const formYearBounds = globalYearBounds ?? getAnnouncementAcademicYearBounds(savedFormYear);
  const access = useGetScheduleManageAccessQuery(currentYear?.id ?? skipToken);
  const selected = useGetSchoolScheduleQuery(selection ?? skipToken);
  const detail = selected.currentData;
  const closeDetails = () => setSelection(undefined);
  const openRecordAction = async (id: string, action: ScheduleRowAction, occurrenceKey?: string) => {
    if (loadingAction) return;
    setLoadingAction({ id, action });
    try {
      const record = await loadDetail({ id, occurrenceKey }).unwrap();
      const available =
        action === 'photos'
          ? record.form.kind === 'Event' && record.state === 'Completed' && record.occurrence
          : record.state === 'Draft' || record.state === 'Scheduled';
      if (!record.canManage || !available) {
        shikshaMitraToast.error({
          message: 'This action is no longer available for the schedule.',
        });
      } else if (action === 'edit') {
        setForm({ existing: record });
      } else if (action === 'photos') {
        setPhotoDetail(record);
      } else {
        setCancellationDetail(record);
      }
    } catch (failure) {
      shikshaMitraToast.error({ message: scheduleError(failure) });
    } finally {
      setLoadingAction(undefined);
    }
  };
  const title = form
    ? form.existing
      ? `Edit ${form.existing.form.kind}`
      : 'Add Event & Meeting'
    : 'Meetings & Events';
  const create = () => setForm({});
  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={title}
        isBack={Boolean(form)}
        onBack={() => formBack.current?.()}
        action={
          !form && access.isFetching && !access.currentData ? (
            <Skeleton
              role="status"
              aria-label="Loading schedule actions"
              variant="rounded"
              width={150}
              height={30}
            />
          ) : !form && access.currentData?.canManage ? (
            <CommunicationCreateButton label="Meeting/Event" onClick={create} />
          ) : undefined
        }
        description={
          form
            ? 'Set the schedule, audience, and delivery channels.'
            : 'Review meetings and events for this academic year.'
        }
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Meetings & Events' },
        ]}
        sx={{ px: 1, flexShrink: 0 }}
      />
      {form && formYearId ? (
        <CompactHeaderHelpContext.Provider value>
          <SchoolScheduleForm
            key={`${formYearId}:${form.existing?.form.id ?? 'new'}`}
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
            existing={form.existing}
            onClose={() => setForm(undefined)}
            onSaved={(saved) => {
              setForm(undefined);
              setSelection(undefined);
              changeStatus(saved.state);
              shikshaMitraToast.success({
                message: saved.state === 'Draft' ? 'Draft saved' : 'Schedule saved',
              });
            }}
          />
        </CompactHeaderHelpContext.Provider>
      ) : null}
      <Box sx={{ display: form ? 'none' : 'flex', flex: 1, minHeight: 0, minWidth: 0 }}>
        <SchoolScheduleTable
          key={currentYear?.id}
          academicYearId={currentYear?.id}
          status={status}
          initialStatus={initialStatus}
          onStatusChange={changeStatus}
          canManage={Boolean(access.currentData?.canManage)}
          scope={academicFilter.yearId === currentYear?.id ? academicFilter.scope : {}}
          onScopeChange={(scope) => setAcademicFilter({ yearId: currentYear?.id, scope })}
          onCreate={create}
          onOpen={(id, occurrenceKey) => setSelection({ id, occurrenceKey })}
          onRecordAction={openRecordAction}
          loadingAction={loadingAction}
        />
      </Box>
      {selection && !form && (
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
                spacing={0.5}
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
                <InfoTooltipIcon
                  compact
                  nearIcon
                  label="Schedule details information"
                  title="Review the saved schedule and choose an occurrence to see its details."
                />
              </Stack>
              {detail && <Label color={scheduleStatusColors[detail.state]}>{detail.state}</Label>}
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
      {cancellationDetail && (
        <ScheduleCancellationDialog
          detail={cancellationDetail}
          onClose={() => setCancellationDetail(undefined)}
          onCancelled={(cancelScope) => {
            if (cancelScope === 'Series') changeStatus('Cancelled');
          }}
        />
      )}
      {photoDetail && (
        <EventPhotosDialog detail={photoDetail} onClose={() => setPhotoDetail(undefined)} />
      )}
    </Box>
  );
}
