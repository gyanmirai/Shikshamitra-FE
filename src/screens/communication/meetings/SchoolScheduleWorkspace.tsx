'use client';

import type { RootState } from 'src/redux/store';
import type { ScheduleScope, ScheduleDetail } from 'src/redux/communication/schoolScheduleApi';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Iconify } from 'src/components/iconify';
import { communicationPaths } from 'src/constants/comminication-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  useGetSchoolScheduleQuery,
  useCancelSchoolScheduleMutation,
  useSaveScheduleResourcesMutation,
  useGetScheduleManageAccessQuery,
  useRespondToSchoolScheduleMutation,
} from 'src/redux/communication/schoolScheduleApi';
import {
  Box,
  Card,
  Chip,
  Link,
  Alert,
  Stack,
  Button,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  LinearProgress,
  FormControlLabel,
} from '@mui/material';

import SchoolScheduleForm, { scheduleError, formatScheduleDate } from './SchoolScheduleForm';
import ScheduleAttachments from './ScheduleAttachments';
import SchoolScheduleTable from './SchoolScheduleTable';

type Selection = { id: string; occurrenceKey?: string };
type FormView = {
  existing?: ScheduleDetail;
  scope?: ScheduleScope;
  occurrenceKey?: string;
};

function ScheduleDetails({
  detail,
  select,
  edit,
  close,
}: {
  detail: ScheduleDetail;
  select: (value: Selection) => void;
  edit: (value: FormView) => void;
  close: () => void;
}) {
  const { form, occurrence } = detail;
  const [scope, setScope] = useState<ScheduleScope>('Occurrence');
  const [pending, setPending] = useState<'edit' | 'cancel'>();
  const [error, setError] = useState('');
  const [entireSeries, setEntireSeries] = useState(false);
  const [guests, setGuests] = useState(0);
  const [resources, setResources] = useState(detail.resources ?? '');
  const [resourceFiles, setResourceFiles] = useState(detail.resourceFiles ?? []);
  const [cancel, cancelState] = useCancelSchoolScheduleMutation();
  const [respond, respondState] = useRespondToSchoolScheduleMutation();
  const [saveResources, resourceState] = useSaveScheduleResourcesMutation();
  const recurring = Boolean(form.repeat || detail.seriesForm?.repeat || detail.dates.length > 1);
  const canEdit = detail.canManage && (detail.state === 'Draft' || detail.state === 'Scheduled');
  const canCancel = detail.canManage && (detail.state === 'Draft' || detail.state === 'Scheduled');
  const updateResponse = async (response: string) => {
    if (!occurrence) return;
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
  const confirmAction = async () => {
    const actionScope = recurring ? scope : 'Series';
    if (pending === 'edit') {
      edit({ existing: detail, scope: actionScope, occurrenceKey: occurrence?.key });
      return;
    }
    if (!form.version) return;
    setError('');
    try {
      await cancel({
        id: form.id,
        version: form.version,
        scope: actionScope,
        occurrenceKey: occurrence?.key,
      }).unwrap();
      shikshaMitraToast.success({
        message: detail.state === 'Draft' ? 'Draft deleted' : 'Cancellation saved',
      });
      close();
    } catch (failure) {
      setError(scheduleError(failure));
    } finally {
      setPending(undefined);
    }
  };
  const storeResources = async () => {
    if (!form.version || !occurrence) return;
    setError('');
    try {
      await saveResources({
        id: form.id,
        version: form.version,
        occurrenceKey: occurrence.key,
        text: resources,
        files: resourceFiles,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Resources saved' });
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };
  return (
    <Stack spacing={2.5}>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
        <Typography variant="h5">{form.title}</Typography>
        <Chip label={detail.state} size="small" />
        <Chip label={form.kind} size="small" />
      </Stack>
      {occurrence && (
        <Typography>
          {formatScheduleDate(occurrence.start, form.timeZone)} –{' '}
          {formatScheduleDate(occurrence.end, form.timeZone)}
          {form.allDay ? ' · All day' : ''}
        </Typography>
      )}
      {detail.dates.length > 1 && (
        <TextField
          select
          label="Occurrence"
          size="small"
          value={detail.dates.some((date) => date.key === occurrence?.key) ? occurrence?.key : ''}
          onChange={(event) => select({ id: form.id, occurrenceKey: event.target.value })}
        >
          <MenuItem value="" disabled>
            Select an upcoming occurrence
          </MenuItem>
          {detail.dates.map((date) => (
            <MenuItem value={date.key} key={date.key}>
              {formatScheduleDate(date.start, form.timeZone)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {form.venue && <Typography>{form.venue}</Typography>}
      {form.joinLink && detail.state !== 'Cancelled' && /^https:\/\//i.test(form.joinLink) && (
        <Link href={form.joinLink} target="_blank" rel="noopener noreferrer">
          Join online
        </Link>
      )}
      {[
        { label: 'Description', text: form.description },
        { label: 'Agenda', text: form.agenda },
        { label: 'Programme', text: form.programme },
      ].map(({ label, text }) =>
        text ? (
          <Box key={label}>
            <Typography variant="subtitle2">{label}</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{text}</Typography>
          </Box>
        ) : null
      )}
      {(form.attachments?.length ?? 0) > 0 && (
        <ScheduleAttachments
          id={form.id}
          academicYearId={form.academicYearId}
          occurrenceKey={occurrence?.key}
          attachments={form.attachments}
        />
      )}
      {detail.canManage && detail.state !== 'Draft' && (
        <Typography variant="body2">
          {detail.invitees} invitees
          {form.responseMode === 'Rsvp' &&
            ` · ${detail.accepted} accepted · ${detail.tentative} tentative · ${detail.declined} declined`}
          {form.responseMode === 'Registration' &&
            ` · ${detail.registered} registered attendees and guests`}
        </Typography>
      )}
      {detail.canRespond && (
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
                      onChange={(_, checked) => setEntireSeries(checked)}
                    />
                  }
                />
              )}
              <Stack direction="row" spacing={1}>
                {['Accepted', 'Tentative', 'Declined'].map((answer, index) => (
                  <Button
                    key={answer}
                    variant="outlined"
                    disabled={respondState.isLoading}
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
                  onChange={(event) => setGuests(Number(event.target.value))}
                  slotProps={{ htmlInput: { min: 0, max: form.maximumGuests } }}
                />
              )}
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  disabled={respondState.isLoading}
                  onClick={() => updateResponse('Registered')}
                >
                  Register
                </Button>
                {detail.myResponse === 'Registered' && (
                  <Button
                    variant="outlined"
                    disabled={respondState.isLoading}
                    onClick={() => updateResponse('Withdrawn')}
                  >
                    Withdraw
                  </Button>
                )}
              </Stack>
            </>
          )}
        </Stack>
      )}
      {detail.state === 'Completed' && occurrence && detail.canManage ? (
        <Stack spacing={1} alignItems="flex-start">
          <TextField
            multiline
            fullWidth
            minRows={3}
            label="Resources and follow-up notes"
            value={resources}
            onChange={(event) => setResources(event.target.value)}
          />
          <ScheduleAttachments
            id={form.id}
            academicYearId={form.academicYearId}
            occurrenceKey={occurrence.key}
            attachments={resourceFiles}
            onChange={setResourceFiles}
          />
          <Button variant="outlined" disabled={resourceState.isLoading} onClick={storeResources}>
            Save resources
          </Button>
        </Stack>
      ) : (
        detail.resources && (
          <Box>
            <Typography variant="subtitle2">Resources</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{detail.resources}</Typography>
          </Box>
        )
      )}
      {(!detail.canManage || detail.state !== 'Completed') &&
        (detail.resourceFiles?.length ?? 0) > 0 && (
          <ScheduleAttachments
            id={form.id}
            academicYearId={form.academicYearId}
            occurrenceKey={occurrence?.key}
            attachments={detail.resourceFiles}
          />
        )}
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        flexWrap="wrap"
        sx={{ '@media print': { display: 'none' } }}
      >
        <Button onClick={close}>Back</Button>
        <Button onClick={() => window.print()}>Print</Button>
        {canEdit && (
          <Button
            variant="contained"
            onClick={() =>
              recurring && detail.state !== 'Draft'
                ? setPending('edit')
                : edit({ existing: detail })
            }
          >
            Edit
          </Button>
        )}
        {canCancel && (
          <Button color="error" onClick={() => setPending('cancel')}>
            {detail.state === 'Draft' ? 'Delete draft' : 'Cancel schedule'}
          </Button>
        )}
      </Stack>
      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => {
          if (!cancelState.isLoading) setPending(undefined);
        }}
        title={
          pending === 'edit'
            ? 'Edit recurring schedule'
            : detail.state === 'Draft'
              ? 'Delete draft?'
              : 'Cancel schedule?'
        }
        content={
          <Stack spacing={2}>
            <Typography>
              {form.title}
              {occurrence ? ` · ${formatScheduleDate(occurrence.start, form.timeZone)}` : ''}
            </Typography>
            {recurring && detail.state !== 'Draft' && (
              <TextField
                select
                fullWidth
                size="small"
                label="Apply to"
                value={scope}
                onChange={(event) => setScope(event.target.value as ScheduleScope)}
              >
                <MenuItem value="Occurrence">This occurrence</MenuItem>
                <MenuItem value="Following">This and following</MenuItem>
                <MenuItem value="Series">Entire series</MenuItem>
              </TextField>
            )}
            {recurring && scope !== 'Occurrence' && (
              <Typography variant="body2">
                This applies to upcoming occurrences in the selected scope. Review the dates before
                confirming.
              </Typography>
            )}
          </Stack>
        }
        action={
          <Button
            disabled={cancelState.isLoading}
            color={pending === 'edit' ? 'primary' : 'error'}
            variant="contained"
            onClick={confirmAction}
          >
            {pending === 'edit' ? 'Continue' : 'Confirm'}
          </Button>
        }
      />
    </Stack>
  );
}

export default function SchoolScheduleWorkspace() {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const [selection, setSelection] = useState<Selection>();
  const [form, setForm] = useState<FormView>();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('scheduleId');
    const occurrenceKey = params.get('occurrence');
    if (id && /^[0-9a-f-]{36}$/i.test(id))
      setSelection({ id, occurrenceKey: occurrenceKey ?? undefined });
  }, []);
  const access = useGetScheduleManageAccessQuery(currentYear?.id ?? skipToken);
  const selected = useGetSchoolScheduleQuery(selection ?? skipToken);
  const title = form
    ? form.existing
      ? `Edit ${form.existing.form.kind.toLowerCase()}`
      : 'New meeting or event'
    : 'Meetings & events';
  const create = () => setForm({});
  return (
    <Stack spacing={2}>
      <CustomBreadcrumbs
        heading={title}
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Meetings & events', href: communicationPaths.schedules },
        ]}
        action={
          !form && !selection && access.currentData?.canManage ? (
            <Button variant="contained" startIcon={<Iconify icon="mdi:plus" />} onClick={create}>
              Meeting or event
            </Button>
          ) : undefined
        }
      />
      {form && currentYear?.id ? (
        <Card sx={{ p: { xs: 2, md: 3 } }}>
          <SchoolScheduleForm
            yearId={currentYear.id}
            yearLabel={
              form.existing?.form.academicYearId === currentYear.id || !form.existing
                ? currentYear.name
                : undefined
            }
            existing={form.existing}
            scope={form.scope}
            occurrenceKey={form.occurrenceKey}
            onClose={() => setForm(undefined)}
            onSaved={(detail) => {
              setForm(undefined);
              setSelection({ id: detail.form.id });
              shikshaMitraToast.success({
                message: detail.state === 'Draft' ? 'Draft saved' : 'Schedule saved',
              });
            }}
          />
        </Card>
      ) : selection ? (
        <Card sx={{ p: 3 }}>
          {selected.isFetching && <LinearProgress />}
          {selected.isError && (
            <Alert
              severity="error"
              action={<Button onClick={() => setSelection(undefined)}>Back</Button>}
            >
              {scheduleError(selected.error)}
            </Alert>
          )}
          {selected.currentData && (
            <ScheduleDetails
              key={`${selection.id}-${selection.occurrenceKey ?? ''}`}
              detail={selected.currentData}
              select={setSelection}
              edit={setForm}
              close={() => setSelection(undefined)}
            />
          )}
        </Card>
      ) : (
        <SchoolScheduleTable
          key={currentYear?.id}
          academicYearId={currentYear?.id}
          canManage={Boolean(access.currentData?.canManage)}
          onCreate={create}
          onOpen={(id) => setSelection({ id })}
        />
      )}
    </Stack>
  );
}
