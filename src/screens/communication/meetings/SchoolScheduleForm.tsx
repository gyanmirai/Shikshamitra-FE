'use client';

import type { IAudience } from 'src/screens/communication/announcement/type';
import type {
  ScheduleKind,
  ScheduleScope,
  ScheduleInput,
  ScheduleDetail,
  SchedulePreview,
  ScheduleSuggestion,
  SchedulePerson,
} from 'src/redux/communication/schoolScheduleApi';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik, FormikProvider } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormSectionCard } from 'src/components/form-section-card';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import AudienceSection from 'src/screens/communication/announcement/components/form/AudienceSection';
import { useGetCommunicationStudentAudienceQuery } from 'src/redux/communication/academic-audience-api';
import { useGetNotificationChannelOptionsQuery } from 'src/redux/communication/setting/notificationChannelSettingsApi';
import {
  useGetScheduleCategoriesQuery,
  useSaveSchoolScheduleMutation,
  usePreviewSchoolScheduleMutation,
  useGetSchoolScheduleRoomsQuery,
  useSuggestSchoolScheduleMutation,
  useGetSchoolScheduleStaffQuery,
} from 'src/redux/communication/schoolScheduleApi';
import {
  Alert,
  Stack,
  Button,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  Autocomplete,
  FormControlLabel,
} from '@mui/material';

import { defaultRepeat, suggestStartDay, ScheduleRepeatFields } from './ScheduleRepeatFields';
import ScheduleAttachments from './ScheduleAttachments';

type FormValues = ScheduleInput & { audience: IAudience[] };
const commonTimeZones = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
];
const requiredMessage = 'This field is required.';
const reminderOptions = [
  { value: 5, label: '5 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
  { value: 10080, label: '1 week before' },
];
const scheduleValidation = Yup.object({
  title: Yup.string().trim().required(requiredMessage).max(256),
  category: Yup.string().required(requiredMessage),
  startLocal: Yup.string().required(requiredMessage),
  endLocal: Yup.string()
    .required(requiredMessage)
    .test('chronology', 'Choose an end after the start.', (end, context) => {
      const { startLocal, allDay } = context.parent as FormValues;
      return !end || !startLocal || (allDay ? end >= startLocal : end > startLocal);
    }),
  timeZone: Yup.string().required(requiredMessage),
  venue: Yup.string().when(['locationMode', 'roomId'], {
    is: (mode: string, roomId?: string) => mode !== 'Online' && !roomId,
    then: (schema) => schema.trim().required(requiredMessage),
  }),
  joinLink: Yup.string().when('locationMode', {
    is: (mode: string) => mode !== 'InPerson',
    then: (schema) =>
      schema
        .trim()
        .required(requiredMessage)
        .url('Enter a valid HTTPS link.')
        .matches(/^https:\/\//i, 'Enter a valid HTTPS link.'),
  }),
});

export function scheduleError(error: unknown) {
  return (
    (error as { data?: { error?: { message?: string } } })?.data?.error?.message ??
    'The request could not be completed. Try again.'
  );
}

export function formatScheduleDate(value: string, timeZone?: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
}

function localDateField(value: string, timeZone: string, allDay: boolean, exclusiveEnd = false) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    numberingSystem: 'latn',
  }).formatToParts(new Date(value));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;
  const date = `${read('year')}-${read('month')}-${read('day')}`;
  if (!allDay) return `${date}T${read('hour')}:${read('minute')}`;
  return exclusiveEnd ? new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10) : date;
}

function initialForm(year: string, existing?: ScheduleDetail): FormValues {
  const defaults: ScheduleInput = {
    id: crypto.randomUUID(),
    academicYearId: year,
    kind: '',
    title: '',
    category: '',
    audienceMode: null,
    groupIds: [],
    people: [],
    coOrganizerIds: [],
    optionalGroup: false,
    timeZone: 'Asia/Kolkata',
    allDay: false,
    repeat: null,
    locationMode: 'InPerson',
    venue: '',
    joinLink: '',
    description: '',
    agenda: '',
    programme: '',
    responseMode: 'CalendarOnly',
    collectGuests: false,
    showAs: 'Busy',
    private: false,
    reminders: [],
    channels: [],
    attachments: [],
  };
  const form = { ...defaults, ...existing?.form };
  return {
    ...form,
    startLocal: form.startLocal?.slice(0, form.allDay ? 10 : 16),
    endLocal: form.endLocal?.slice(0, form.allDay ? 10 : 16),
    audience: form.groupIds.map((id) => ({
      kind: 'group',
      value: id,
      label: 'Saved group',
      color: undefined,
      name: 'Saved group',
    })),
  };
}

function payload(values: FormValues): ScheduleInput {
  const { audience, ...form } = values;
  const normalDate = (value?: string) =>
    value ? (value.length === 10 ? `${value}T00:00:00` : value) : undefined;
  return {
    ...form,
    groupIds: form.audienceMode === 'CustomGroup' ? audience.map((item) => item.value) : [],
    autoGroup: form.audienceMode === 'AutoGroup' ? form.autoGroup : undefined,
    startLocal: normalDate(form.startLocal),
    endLocal: normalDate(form.endLocal),
    repeat: form.repeat && { ...form.repeat, until: normalDate(form.repeat.until) },
    venue: form.locationMode === 'Online' ? '' : form.venue,
    roomId: form.locationMode === 'Online' ? undefined : form.roomId,
    joinLink: form.locationMode === 'InPerson' ? '' : form.joinLink,
    registrationClosesMinutesBefore:
      form.responseMode === 'Registration' ? form.registrationClosesMinutesBefore : undefined,
    capacity: form.responseMode === 'Registration' ? form.capacity : undefined,
    collectGuests: form.responseMode === 'Registration' && form.collectGuests,
    maximumGuests:
      form.responseMode === 'Registration' && form.collectGuests ? form.maximumGuests : undefined,
  };
}

export default function SchoolScheduleForm({
  yearId,
  yearLabel,
  existing,
  scope = 'Series',
  occurrenceKey,
  calendarDate,
  onClose,
  onSaved,
}: {
  yearId: string;
  yearLabel?: string;
  existing?: ScheduleDetail;
  scope?: ScheduleScope;
  occurrenceKey?: string;
  calendarDate?: string;
  onClose: () => void;
  onSaved: (detail: ScheduleDetail) => void;
}) {
  const [initial] = useState(() => {
    const source =
      existing?.seriesForm && scope === 'Series'
        ? { ...existing, form: existing.seriesForm }
        : existing;
    const form = initialForm(yearId, source);
    const next =
      scope === 'Series'
        ? existing?.dates.find((slot) => new Date(slot.start) > new Date())
        : existing?.occurrence;
    if (
      next &&
      (scope !== 'Series' ||
        (existing?.state !== 'Draft' && form.startLocal && form.startLocal.slice(0, 10) < next.key))
    ) {
      form.startLocal = localDateField(next.start, form.timeZone, form.allDay);
      form.endLocal = localDateField(next.end, form.timeZone, form.allDay, true);
    }
    if (scope === 'Occurrence') return { ...form, repeat: null };
    if (scope === 'Following' && existing?.seriesForm) form.repeat = existing.seriesForm.repeat;
    const remaining =
      scope === 'Following' ? existing?.remainingFromOccurrence : existing?.remainingUpcoming;
    if (form.repeat?.endMode === 'After' && remaining && remaining > 0) {
      form.repeat = { ...form.repeat, count: remaining };
    }
    if (!existing && calendarDate) {
      form.startLocal = `${calendarDate}T09:00`;
      form.endLocal = `${calendarDate}T09:30`;
    }
    return form;
  });
  const [repeatMode, setRepeatMode] = useState(initial.repeat ? 'Custom' : 'None');
  const [error, setError] = useState('');
  const [pendingType, setPendingType] = useState<ScheduleKind>();
  const [discard, setDiscard] = useState(false);
  const [review, setReview] = useState<{ data: SchedulePreview; form: ScheduleInput }>();
  const [preview, previewState] = usePreviewSchoolScheduleMutation();
  const [save, saveState] = useSaveSchoolScheduleMutation();
  const [suggest, suggestionState] = useSuggestSchoolScheduleMutation();
  const [loadRooms, setLoadRooms] = useState(false);
  const [suggestions, setSuggestions] = useState<ScheduleSuggestion[]>();
  const formik = useFormik({ initialValues: initial, onSubmit: () => {} });
  const { values, setFieldValue } = formik;
  const scheduled = Boolean(existing && existing.state !== 'Draft');
  const categories = useGetScheduleCategoriesQuery(
    values.kind ? { academicYearId: values.academicYearId, kind: values.kind } : skipToken
  );
  const channels = useGetNotificationChannelOptionsQuery(
    values.kind && values.academicYearId ? values.academicYearId : skipToken
  );
  const configuredChannels = channels.currentData ?? [];
  const channelOptions = [
    ...configuredChannels,
    ...values.channels
      .filter((id) => !configuredChannels.some((option) => Number(option.id) === id))
      .map((id) => ({
        id: String(id),
        label: channels.currentData
          ? `${channelLabel(id)} (removed from settings)`
          : channelLabel(id),
      })),
  ];
  const rooms = useGetSchoolScheduleRoomsQuery(
    loadRooms && values.startLocal && !values.allDay && values.locationMode !== 'Online'
      ? { academicYearId: values.academicYearId, localDate: values.startLocal.slice(0, 10) }
      : skipToken
  );
  const [search, setSearch] = useState('');
  const [personKind, setPersonKind] = useState<SchedulePerson['kind']>('Student');
  const [organizerSearch, setOrganizerSearch] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});
  const people = useGetCommunicationStudentAudienceQuery(
    values.kind && personKind !== 'Staff' && search.trim().length >= 2
      ? { academicYearId: values.academicYearId, search: search.trim(), maxResultCount: 15 }
      : skipToken
  );
  const staff = useGetSchoolScheduleStaffQuery(
    values.kind && personKind === 'Staff' && search.trim().length >= 2
      ? { academicYearId: values.academicYearId, search: search.trim() }
      : skipToken
  );
  const organizers = useGetSchoolScheduleStaffQuery(
    values.kind && organizerSearch.trim().length >= 2
      ? { academicYearId: values.academicYearId, search: organizerSearch.trim() }
      : skipToken
  );
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setFieldValue(key, value);
  };
  const fieldError = (field: keyof FormValues) =>
    formik.errors[field] ? String(formik.errors[field]) : undefined;
  const applyType = (kind: ScheduleKind) => {
    formik.setValues((previous) => ({
      ...previous,
      kind,
      category: '',
      agenda: '',
      programme: '',
      optionalGroup: false,
      people: previous.people.map((person) => ({ ...person, optional: false })),
      responseMode:
        previous.responseMode === 'Registration' ? 'CalendarOnly' : previous.responseMode,
      registrationClosesMinutesBefore: undefined,
      capacity: undefined,
      collectGuests: false,
      maximumGuests: undefined,
      showAs: formik.touched.showAs ? previous.showAs : kind === 'Meeting' ? 'Busy' : 'Free',
    }));
    formik.setErrors({});
    setPendingType(undefined);
  };
  const changeType = (next: ScheduleKind) => {
    if (values.kind === next) return;
    if (
      values.category ||
      values.agenda ||
      values.programme ||
      values.responseMode === 'Registration' ||
      values.optionalGroup ||
      values.people.some((person) => person.optional)
    )
      setPendingType(next);
    else applyType(next);
  };
  const saveDraft = async () => {
    setError('');
    if (!values.kind || !values.title.trim() || values.title.length > 256) {
      formik.setFieldError('title', 'Enter a title of up to 256 characters.');
      document.getElementById('schedule-title')?.focus();
      return;
    }
    try {
      onSaved(await save({ form: payload(values), schedule: false, scope }).unwrap());
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };
  const reviewSchedule = async () => {
    setError('');
    formik.setErrors({});
    try {
      scheduleValidation.validateSync(values, { abortEarly: false });
      const form = payload(values);
      setReview({ data: await preview(form).unwrap(), form });
    } catch (failure) {
      if (failure instanceof Yup.ValidationError) {
        failure.inner.forEach(({ path, message }) => {
          if (path) formik.setFieldError(path, message);
        });
        const first = failure.inner[0]?.path;
        if (first) document.getElementById(`schedule-${first}`)?.focus();
      } else setError(scheduleError(failure));
    }
  };
  const confirmSchedule = async () => {
    if (!review) return;
    setError('');
    try {
      const result = await save({
        form: review.form,
        schedule: true,
        audienceVersion: review.data.audienceVersion,
        scope,
        occurrenceKey,
      }).unwrap();
      onSaved(result);
    } catch (failure) {
      setReview(undefined);
      setError(scheduleError(failure));
    }
  };
  const findTimes = async () => {
    setError('');
    try {
      setSuggestions(await suggest(payload(values)).unwrap());
    } catch (failure) {
      setSuggestions(undefined);
      setError(scheduleError(failure));
    }
  };
  const suggested = values.repeat ? suggestStartDay(values.repeat, values.startLocal) : undefined;
  const applySuggestedDate = () => {
    if (!suggested || !values.startLocal) return;
    const previous = values.startLocal.slice(0, 10);
    const delta = Date.parse(suggested) - Date.parse(previous);
    const shift = (value?: string) =>
      value &&
      `${new Date(Date.parse(value.slice(0, 10)) + delta).toISOString().slice(0, 10)}${value.slice(10)}`;
    set('startLocal', shift(values.startLocal));
    set('endLocal', shift(values.endLocal));
  };
  const changeAllDay = (allDay: boolean) => {
    formik.setValues((previous) => ({
      ...previous,
      allDay,
      roomId: allDay ? undefined : previous.roomId,
      startLocal:
        previous.startLocal &&
        (allDay ? previous.startLocal.slice(0, 10) : `${previous.startLocal.slice(0, 10)}T09:00`),
      endLocal:
        previous.endLocal &&
        (allDay ? previous.endLocal.slice(0, 10) : `${previous.endLocal.slice(0, 10)}T10:00`),
    }));
  };
  const changeStart = (startLocal: string) => {
    set('startLocal', startLocal);
    if (repeatMode === 'Weekly' && values.repeat)
      set('repeat', { ...values.repeat, days: defaultRepeat('Weekly', startLocal).days });
    if (values.allDay && startLocal && !values.endLocal) set('endLocal', startLocal);
  };
  const busy = previewState.isLoading || saveState.isLoading;
  const textField = (
    key: 'title' | 'venue' | 'joinLink' | 'description' | 'agenda' | 'programme',
    label: string,
    multiline = false
  ) => (
    <TextField
      id={`schedule-${key}`}
      label={label}
      size="small"
      fullWidth
      multiline={multiline}
      minRows={multiline ? 3 : undefined}
      value={values[key] ?? ''}
      onChange={(event) => set(key, event.target.value)}
      error={Boolean(fieldError(key))}
      helperText={fieldError(key)}
    />
  );
  return (
    <FormikProvider value={formik}>
      <Stack spacing={2.5}>
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
        <FormSectionCard title="Basic details" icon={GlobalIcons.studentProfile}>
          <Stack spacing={2}>
            <TextField
              select
              label="Type"
              required
              size="small"
              value={values.kind}
              disabled={scheduled}
              onChange={(event) => changeType(event.target.value as ScheduleKind)}
            >
              <MenuItem value="" disabled>
                Select type
              </MenuItem>
              <MenuItem value="Meeting">Meeting</MenuItem>
              <MenuItem value="Event">Event</MenuItem>
            </TextField>
            {values.kind && (
              <>
                {yearLabel && (
                  <Typography variant="body2" color="text.secondary">
                    Academic year {yearLabel}
                  </Typography>
                )}
                {textField('title', 'Title')}
                <TextField
                  select
                  id="schedule-category"
                  required
                  size="small"
                  label={`${values.kind} type`}
                  value={values.category ?? ''}
                  onChange={(event) => set('category', event.target.value)}
                  error={Boolean(fieldError('category') || categories.isError)}
                  helperText={
                    fieldError('category') ??
                    (categories.isError
                      ? 'Could not load categories.'
                      : categories.currentData?.length === 0
                        ? 'An active category is required in Calendar settings.'
                        : undefined)
                  }
                >
                  <MenuItem value="" disabled>
                    Select a category
                  </MenuItem>
                  {values.category &&
                    !categories.currentData?.some((item) => item.id === values.category) && (
                      <MenuItem value={values.category} disabled>
                        Saved category
                      </MenuItem>
                    )}
                  {categories.currentData?.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
                <Autocomplete
                  multiple
                  fullWidth
                  size="small"
                  loading={organizers.isFetching}
                  options={organizers.currentData ?? []}
                  filterOptions={(options) => options}
                  getOptionKey={(item) => item.id}
                  getOptionLabel={(item) => item.name}
                  isOptionEqualToValue={(left, right) => left.id === right.id}
                  value={values.coOrganizerIds.map((id) => ({
                    id,
                    name: names[id] ?? 'Saved co-organizer',
                  }))}
                  onInputChange={(_, value) => setOrganizerSearch(value)}
                  onChange={(_, selected) => {
                    setNames((previous) => ({
                      ...previous,
                      ...Object.fromEntries(selected.map((item) => [item.id, item.name])),
                    }));
                    set(
                      'coOrganizerIds',
                      selected.map((item) => item.id)
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Co-organizers"
                      helperText="Search staff assigned to this academic year."
                    />
                  )}
                />
              </>
            )}
          </Stack>
        </FormSectionCard>
        {values.kind && (
          <>
            <AudienceSection academicYearId={values.academicYearId} />
            <Stack spacing={2}>
              {values.audienceMode && (
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Button
                    onClick={() =>
                      formik.setValues((previous) => ({
                        ...previous,
                        audienceMode: null,
                        audience: [],
                        autoGroup: undefined,
                      }))
                    }
                  >
                    Clear group audience
                  </Button>
                  {values.kind === 'Meeting' && (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={values.optionalGroup}
                          onChange={(_, checked) => set('optionalGroup', checked)}
                        />
                      }
                      label="Group attendance is optional"
                    />
                  )}
                </Stack>
              )}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  size="small"
                  label="Invite as"
                  value={personKind}
                  onChange={(event) => setPersonKind(event.target.value as typeof personKind)}
                >
                  <MenuItem value="Student">Student</MenuItem>
                  <MenuItem value="Parents">Parent or guardian</MenuItem>
                  <MenuItem value="Staff">Staff</MenuItem>
                </TextField>
                <Autocomplete
                  fullWidth
                  size="small"
                  value={null}
                  options={
                    personKind === 'Staff'
                      ? (staff.currentData ?? [])
                      : (people.currentData?.items ?? [])
                  }
                  filterOptions={(options) => options}
                  loading={people.isFetching || staff.isFetching}
                  getOptionLabel={(item) => item.name}
                  getOptionKey={(item) => item.id}
                  onInputChange={(_, input) => setSearch(input)}
                  onChange={(_, item) => {
                    if (
                      !item ||
                      values.people.some(
                        (person) => person.kind === personKind && person.id === item.id
                      )
                    )
                      return;
                    setNames((previous) => ({ ...previous, [item.id]: item.name }));
                    set('people', [
                      ...values.people,
                      { id: item.id, kind: personKind, optional: false },
                    ]);
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Find people"
                      helperText={
                        personKind === 'Parents'
                          ? 'Search by student name to invite the linked guardians.'
                          : 'Enter at least two characters.'
                      }
                    />
                  )}
                />
              </Stack>
              {values.people.map((person, index) => (
                <Stack
                  key={`${person.kind}-${person.id}`}
                  direction="row"
                  alignItems="center"
                  spacing={2}
                >
                  <Typography variant="body2">
                    {names[person.id] ?? 'Saved invitee'} ·{' '}
                    {person.kind === 'Parents' ? 'Parent or guardian' : person.kind}
                  </Typography>
                  {values.kind === 'Meeting' && (
                    <FormControlLabel
                      label="Optional"
                      control={
                        <Checkbox
                          size="small"
                          checked={person.optional}
                          onChange={(_, optional) =>
                            set(
                              'people',
                              values.people.map((member, i) =>
                                i === index ? { ...member, optional } : member
                              )
                            )
                          }
                        />
                      }
                    />
                  )}
                  <Button
                    size="small"
                    onClick={() =>
                      set(
                        'people',
                        values.people.filter((_, i) => i !== index)
                      )
                    }
                  >
                    Remove
                  </Button>
                </Stack>
              ))}
            </Stack>
            <FormSectionCard title="Date and time" icon={GlobalIcons.studentProfile}>
              <Stack spacing={2}>
                <FormControlLabel
                  label="All day"
                  control={
                    <Checkbox
                      checked={values.allDay}
                      onChange={(_, checked) => changeAllDay(checked)}
                    />
                  }
                />
                <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
                  <TextField
                    id="schedule-startLocal"
                    label="Start"
                    type={values.allDay ? 'date' : 'datetime-local'}
                    size="small"
                    value={values.startLocal ?? ''}
                    onChange={(event) => changeStart(event.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                    error={Boolean(fieldError('startLocal'))}
                    helperText={fieldError('startLocal')}
                  />
                  <TextField
                    id="schedule-endLocal"
                    label="End"
                    type={values.allDay ? 'date' : 'datetime-local'}
                    size="small"
                    value={values.endLocal ?? ''}
                    onChange={(event) => set('endLocal', event.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                    error={Boolean(fieldError('endLocal'))}
                    helperText={fieldError('endLocal')}
                  />
                  <Autocomplete
                    fullWidth
                    freeSolo
                    size="small"
                    options={commonTimeZones}
                    value={values.timeZone}
                    onInputChange={(_, value) => set('timeZone', value)}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        id="schedule-timeZone"
                        label="Time zone"
                        error={Boolean(fieldError('timeZone'))}
                        helperText={fieldError('timeZone')}
                      />
                    )}
                  />
                </Stack>
                {scope !== 'Occurrence' && (
                  <ScheduleRepeatFields
                    value={values.repeat}
                    mode={repeatMode}
                    date={values.startLocal}
                    onChange={(rule, mode) => {
                      set('repeat', rule);
                      if (mode) setRepeatMode(mode);
                    }}
                  />
                )}
                {suggested && (
                  <Alert
                    severity="info"
                    action={<Button onClick={applySuggestedDate}>Use date</Button>}
                  >
                    The next date matching this pattern is {suggested}.
                  </Alert>
                )}
              </Stack>
            </FormSectionCard>
            <FormSectionCard title="Location" icon={GlobalIcons.studentProfile}>
              <Stack spacing={2}>
                <TextField
                  select
                  size="small"
                  label="Location mode"
                  value={values.locationMode}
                  onChange={(event) =>
                    set('locationMode', event.target.value as ScheduleInput['locationMode'])
                  }
                >
                  <MenuItem value="InPerson">In person</MenuItem>
                  <MenuItem value="Online">Online</MenuItem>
                  <MenuItem value="Hybrid">Hybrid</MenuItem>
                </TextField>
                {values.locationMode !== 'Online' && (
                  <>
                    {textField('venue', 'Venue')}
                    {!values.allDay && values.startLocal && (
                      <Button sx={{ alignSelf: 'flex-start' }} onClick={() => setLoadRooms(true)}>
                        Find a room
                      </Button>
                    )}
                    {!values.allDay && (loadRooms || values.roomId) && (
                      <TextField
                        select
                        size="small"
                        label="Managed room"
                        value={values.roomId ?? ''}
                        error={rooms.isError}
                        helperText={
                          rooms.isError
                            ? 'Matching rooms could not be loaded.'
                            : rooms.isFetching
                              ? 'Loading rooms…'
                              : undefined
                        }
                        onChange={(event) => {
                          set('roomId', event.target.value || undefined);
                          const room = rooms.currentData?.find(
                            (item) => item.id === event.target.value
                          );
                          if (room) set('venue', room.name);
                        }}
                      >
                        <MenuItem value="">Use a named venue</MenuItem>
                        {values.roomId &&
                          !rooms.currentData?.some((item) => item.id === values.roomId) && (
                            <MenuItem value={values.roomId}>
                              {values.venue || 'Saved room'}
                            </MenuItem>
                          )}
                        {rooms.currentData?.map((item) => (
                          <MenuItem value={item.id} key={item.id}>
                            {item.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  </>
                )}
                {values.locationMode !== 'InPerson' && textField('joinLink', 'Online join link')}
                {!values.allDay && (
                  <Button
                    sx={{ alignSelf: 'flex-start' }}
                    variant="outlined"
                    disabled={!values.startLocal || !values.endLocal || suggestionState.isLoading}
                    onClick={findTimes}
                  >
                    Open Scheduler
                  </Button>
                )}
                {suggestions?.length === 0 && (
                  <Alert severity="info">No suggested times were found for this date.</Alert>
                )}
                {suggestions?.map((item) => (
                  <Stack
                    key={item.startLocal}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    alignItems={{ sm: 'center' }}
                  >
                    <Typography variant="body2">
                      {item.startLocal.slice(11, 16)}–{item.endLocal.slice(11, 16)} ·{' '}
                      {item.conflicts} known conflicts
                      {item.unknown > 0 ? ` · ${item.unknown} unknown` : ''}
                    </Typography>
                    <Button
                      size="small"
                      onClick={() => {
                        set('startLocal', item.startLocal.slice(0, 16));
                        set('endLocal', item.endLocal.slice(0, 16));
                        setSuggestions(undefined);
                      }}
                    >
                      Use time
                    </Button>
                  </Stack>
                ))}
              </Stack>
            </FormSectionCard>
            <FormSectionCard title="Details" icon={GlobalIcons.studentProfile}>
              <Stack spacing={2}>
                {textField('description', 'Description', true)}
                {values.kind === 'Meeting'
                  ? textField('agenda', 'Agenda', true)
                  : textField('programme', 'Programme and arrival information', true)}
                <ScheduleAttachments
                  id={values.id}
                  academicYearId={values.academicYearId}
                  attachments={values.attachments}
                  onChange={(attachments) => set('attachments', attachments)}
                />
              </Stack>
            </FormSectionCard>
            <FormSectionCard
              title="Responses and calendar options"
              icon={GlobalIcons.studentProfile}
            >
              <Stack spacing={2}>
                <TextField
                  select
                  size="small"
                  label="Response"
                  value={values.responseMode}
                  onChange={(event) =>
                    set('responseMode', event.target.value as ScheduleInput['responseMode'])
                  }
                >
                  <MenuItem value="CalendarOnly">Calendar only</MenuItem>
                  <MenuItem value="Rsvp">RSVP</MenuItem>
                  {values.kind === 'Event' && (
                    <MenuItem value="Registration">Registration</MenuItem>
                  )}
                </TextField>
                {values.responseMode === 'Registration' && (
                  <>
                    <TextField
                      type="number"
                      size="small"
                      label="Capacity per occurrence"
                      value={values.capacity ?? ''}
                      onChange={(event) =>
                        set('capacity', event.target.value ? Number(event.target.value) : undefined)
                      }
                      slotProps={{ htmlInput: { min: 1 } }}
                    />
                    <TextField
                      type="number"
                      size="small"
                      label="Registration closes this many minutes before start"
                      value={values.registrationClosesMinutesBefore ?? ''}
                      onChange={(event) =>
                        set(
                          'registrationClosesMinutesBefore',
                          event.target.value ? Number(event.target.value) : undefined
                        )
                      }
                      slotProps={{ htmlInput: { min: 1 } }}
                    />
                    <FormControlLabel
                      label="Collect guest count"
                      control={
                        <Checkbox
                          checked={values.collectGuests}
                          onChange={(_, checked) => set('collectGuests', checked)}
                        />
                      }
                    />
                    {values.collectGuests && (
                      <TextField
                        type="number"
                        size="small"
                        label="Maximum guests per invitee"
                        value={values.maximumGuests ?? ''}
                        onChange={(event) =>
                          set(
                            'maximumGuests',
                            event.target.value ? Number(event.target.value) : undefined
                          )
                        }
                        slotProps={{ htmlInput: { min: 1, max: 100 } }}
                      />
                    )}
                  </>
                )}
                <TextField
                  select
                  size="small"
                  label="Show as"
                  value={values.showAs}
                  onChange={(event) => {
                    formik.setFieldTouched('showAs', true);
                    set('showAs', event.target.value as ScheduleInput['showAs']);
                  }}
                >
                  <MenuItem value="Free">Free</MenuItem>
                  <MenuItem value="Busy">Busy</MenuItem>
                  <MenuItem value="Tentative">Tentative</MenuItem>
                  <MenuItem value="OutOfOffice">Out of office</MenuItem>
                </TextField>
                <FormControlLabel
                  label="Private calendar details"
                  control={
                    <Checkbox
                      checked={values.private}
                      onChange={(_, checked) => set('private', checked)}
                    />
                  }
                />
                <Autocomplete
                  multiple
                  size="small"
                  filterSelectedOptions
                  loading={channels.isFetching}
                  options={channelOptions}
                  value={channelOptions.filter((item) => values.channels.includes(Number(item.id)))}
                  noOptionsText="No notification channels are available."
                  getOptionLabel={(item) => item.label}
                  getOptionKey={(item) => item.id}
                  isOptionEqualToValue={(left, right) => left.id === right.id}
                  onChange={(_, items) => {
                    set(
                      'channels',
                      items.map((item) => Number(item.id))
                    );
                    if (!items.length) set('reminders', []);
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Notification channels"
                      helperText={
                        channels.isError
                          ? 'Configured channels could not be loaded.'
                          : 'Delivery uses the school’s enabled schedule notification rule.'
                      }
                      error={channels.isError}
                    />
                  )}
                />
                {values.channels.length > 0 && (
                  <Autocomplete
                    multiple
                    size="small"
                    options={reminderOptions}
                    limitTags={3}
                    value={reminderOptions.filter((item) => values.reminders.includes(item.value))}
                    getOptionLabel={(item) => item.label}
                    getOptionDisabled={(item) =>
                      values.reminders.length >= 5 && !values.reminders.includes(item.value)
                    }
                    isOptionEqualToValue={(left, right) => left.value === right.value}
                    onChange={(_, items) =>
                      set(
                        'reminders',
                        items.map((item) => item.value)
                      )
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Reminders"
                        helperText="Choose up to five reminders for each occurrence."
                      />
                    )}
                  />
                )}
              </Stack>
            </FormSectionCard>
          </>
        )}
        <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap">
          <Button disabled={busy} onClick={() => (formik.dirty ? setDiscard(true) : onClose())}>
            Cancel
          </Button>
          {values.kind && !scheduled && (
            <Button disabled={busy} variant="outlined" onClick={saveDraft}>
              Save draft
            </Button>
          )}
          {values.kind && (
            <Button disabled={busy} variant="contained" onClick={reviewSchedule}>
              {scheduled ? 'Review changes' : 'Review & schedule'}
            </Button>
          )}
        </Stack>
      </Stack>
      <ConfirmDialog
        open={Boolean(pendingType)}
        onClose={() => setPendingType(undefined)}
        title="Change type?"
        content="The category, agenda or programme, registration settings, and attendee roles will be cleared. The invitees and shared fields will be kept."
        action={
          <Button variant="contained" onClick={() => pendingType && applyType(pendingType)}>
            Change type
          </Button>
        }
      />
      <ConfirmDialog
        open={discard}
        onClose={() => setDiscard(false)}
        title="Discard changes?"
        content="Changes made in this form will be lost."
        action={
          <Button color="error" variant="contained" onClick={onClose}>
            Discard
          </Button>
        }
      />
      <ConfirmDialog
        open={Boolean(review)}
        onClose={() => {
          if (!saveState.isLoading) setReview(undefined);
        }}
        title={scheduled ? 'Confirm changes' : 'Review schedule'}
        content={
          review && (
            <Stack spacing={1}>
              <Typography variant="subtitle1">{review.form.title}</Typography>
              <Typography variant="body2">
                {review.data.recipients} unique invitees
                {values.kind === 'Meeting'
                  ? ` · ${review.data.required} required · ${review.data.optional} optional`
                  : ''}
              </Typography>
              <Typography variant="body2">
                {review.data.occurrenceCount ?? 'Open-ended series'}
                {review.data.occurrenceCount === null ? '' : ' occurrence(s)'}
              </Typography>
              {review.form.venue && <Typography variant="body2">{review.form.venue}</Typography>}
              <Typography variant="body2">
                {review.form.channels.length
                  ? `${review.form.channels.length} notification channel(s) · ${review.form.reminders.length} reminder(s) per occurrence`
                  : 'Calendar entry only'}
              </Typography>
              {review.data.warnings.map((warning) => (
                <Alert severity="warning" key={warning}>
                  {warning}
                </Alert>
              ))}
              {review.data.conflicts.map((conflict) => (
                <Alert severity="error" key={conflict}>
                  {conflict}
                </Alert>
              ))}
              <Stack sx={{ maxHeight: 230, overflow: 'auto' }}>
                {review.data.dates.map((item) => (
                  <Typography key={item.key} variant="body2">
                    {formatScheduleDate(item.start, review.form.timeZone)}
                  </Typography>
                ))}
              </Stack>
            </Stack>
          )
        }
        action={
          <Button
            disabled={saveState.isLoading || Boolean(review?.data.conflicts.length)}
            variant="contained"
            onClick={confirmSchedule}
          >
            {scheduled ? 'Save changes' : 'Schedule'}
          </Button>
        }
      />
    </FormikProvider>
  );
}
