'use client';

import type { Ref } from 'react';
import type { IAudience } from 'src/screens/communication/announcement/type';
import type {
  ScheduleKind,
  ScheduleInput,
  ScheduleDetail,
  SchedulePreview,
} from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useState, useEffect, useImperativeHandle } from 'react';
import { getIn, setIn, useFormik, FormikProvider } from 'formik';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import AudienceSection from 'src/screens/communication/announcement/components/form/AudienceSection';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useGetNotificationChannelOptionsQuery } from 'src/redux/communication/setting/notificationChannelSettingsApi';
import {
  Grid,
  Alert,
  Stack,
  Paper,
  Button,
  Skeleton,
  TextField,
  FormLabel,
  Typography,
  FormControl,
  FormHelperText,
} from '@mui/material';
import {
  useGetScheduleCategoriesQuery,
  useSaveSchoolScheduleMutation,
  useGetSchoolScheduleRoomsQuery,
  usePreviewSchoolScheduleMutation,
} from 'src/redux/communication/schoolScheduleApi';

import { scheduleMessageHtml } from './scheduleMessage';
import ScheduleAttachments from './ScheduleAttachments';
import ScheduleReviewDialog from './ScheduleReviewDialog';
import { createAutoAudience } from '../announcement/audienceSelection';
import { scheduleSections, displayLocationMode } from './schedulePresentation';
import { useCommunicationYearGuard } from '../hooks/use-communication-year-guard';
import { ChannelFormatPanel } from '../announcement/components/form/ChannelFormats';
import CommunicationChannelChoices from '../components/CommunicationChannelChoices';
import ScheduleDateField, { inScheduleDateRange, invalidScheduleDate } from './ScheduleDateField';
import {
  suggestStartDay,
  repeatUntilError,
  initialRepeatMode,
  ScheduleRepeatFields,
  repeatAfterStartChange,
} from './ScheduleRepeatFields';

import type { ScheduleDateRange } from './ScheduleDateField';

type MeetingTiming = { meetingDate?: string; startTime?: string; endTime?: string };
type FormValues = ScheduleInput &
  MeetingTiming & {
    audience: IAudience[];
    message: string;
    repeatEnabled: boolean;
  };
const meetingField = { xs: 12, sm: 4 } as const;

function splitMeetingTiming(form: ScheduleInput): MeetingTiming {
  return {
    meetingDate: (form.startLocal || form.endLocal)?.slice(0, 10),
    startTime: form.startLocal?.slice(11, 16),
    endTime: form.endLocal?.slice(11, 16),
  };
}

function meetingDateTime(date?: string, time?: string) {
  if (!date || !time) return undefined;
  if (date === invalidScheduleDate || time === invalidScheduleDate) return invalidScheduleDate;
  return `${date}T${time}`;
}

function schoolNextMinute(timeZone: string) {
  const next = (Math.floor(Date.now() / 60_000) + 1) * 60_000;
  return localDateField(new Date(next).toISOString(), timeZone, false);
}
const locationFields = { xs: 12, sm: 6, lg: 4 } as const;
const namedVenue = 'named-venue';
const half = { xs: 12, sm: 6 } as const;
const kindOptions = [
  { value: 'Meeting', label: 'Meeting' },
  { value: 'Event', label: 'Event' },
];
const locationOptions = Object.entries(displayLocationMode).map(([value, label]) => ({
  value,
  label,
}));
const scheduleValidation = Yup.object({
  category: Yup.string().required('Choose a meeting or event type.'),
  audienceMode: Yup.string()
    .nullable()
    .test('audience', 'Choose an audience mode.', (mode, context) =>
      Boolean(mode || (context.parent as FormValues).people.length)
    ),
  audience: Yup.array().when('audienceMode', {
    is: 'CustomGroup',
    then: (schema) => schema.min(1, 'Choose at least one saved group.'),
  }),
  autoGroup: Yup.object({
    roles: Yup.array().when('$useAutoGroup', {
      is: true,
      then: (schema) => schema.required().min(1, 'Choose at least one recipient type.'),
    }),
  }).default(undefined),
  locationMode: Yup.string()
    .oneOf(['InPerson', 'Online', 'Hybrid'], 'Choose a location mode.')
    .required('Choose a location mode.'),
  channels: Yup.array().min(1, 'Select at least one delivery channel.'),
  venue: Yup.string().when(['locationMode', 'roomId'], {
    is: (mode: string, roomId?: string) => mode !== 'Online' && !roomId,
    then: (schema) => schema.trim().required('Enter a venue.'),
  }),
  joinLink: Yup.string().when('locationMode', {
    is: (mode: string) => mode !== 'InPerson',
    then: (schema) =>
      schema
        .trim()
        .required('Enter an online join link.')
        .url('Enter a valid HTTPS link.')
        .matches(/^https:\/\//i, 'Enter a valid HTTPS link.'),
  }),
});

export function scheduleError(error: unknown) {
  return parseApiProblemDetail(error).detail;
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
    ...splitMeetingTiming(form),
    venue: form.venue ?? '',
    joinLink: form.joinLink ?? '',
    repeatEnabled: Boolean(form.repeat),
    message: scheduleMessageHtml(form),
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

function payload(values: FormValues, initial: FormValues): ScheduleInput {
  const { audience, message, meetingDate, startTime, endTime, repeatEnabled, ...form } = values;
  const messageChanged = message !== initial.message || form.kind !== initial.kind;
  const normalDate = (value?: string) =>
    value ? (value.length === 10 ? `${value}T00:00:00` : value) : undefined;
  return {
    ...form,
    ...(messageChanged && { description: message, agenda: '', programme: '' }),
    inboxFormat: form.channels.includes(CommunicationChannelType.InApp) ? form.inboxFormat : null,
    groupIds: form.audienceMode === 'CustomGroup' ? audience.map((item) => item.value) : [],
    autoGroup: form.audienceMode === 'AutoGroup' ? form.autoGroup : undefined,
    startLocal: normalDate(form.startLocal),
    endLocal: normalDate(form.endLocal),
    repeat: form.repeat && {
      ...form.repeat,
      until: form.repeat.endMode === 'OnDate' ? normalDate(form.repeat.until) : undefined,
    },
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

const fieldSelectors: Record<string, string> = {
  audienceMode: '#announcement-audience-mode-field input',
  'autoGroup.roles': '#announcement-audience-recipients',
  audience: '#announcement-audience-groups',
  message: '[aria-labelledby="schedule-message-label"][contenteditable="true"]',
  channels: '#schedule-channels-group',
};

function scheduleFieldErrors(
  values: FormValues,
  initial: FormValues,
  range: ScheduleDateRange | undefined,
  scheduling: boolean
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.kind) return { kind: 'Choose a type.' };
  if (!values.title.trim()) errors.title = 'Enter a title.';
  else if (values.title.length > 256) errors.title = 'Enter up to 256 characters.';

  if (scheduling) {
    try {
      scheduleValidation.validateSync(
        { ...values, autoGroup: values.autoGroup ?? createAutoAudience() },
        {
          abortEarly: false,
          context: { useAutoGroup: values.audienceMode === 'AutoGroup' },
        }
      );
    } catch (failure) {
      if (!(failure instanceof Yup.ValidationError)) throw failure;
      failure.inner.forEach(({ path, message }) => {
        if (path) errors[path] ??= message;
      });
    }
  }

  if (
    values.message.length > 10000 &&
    (values.message !== initial.message || values.kind !== initial.kind)
  ) {
    errors.message = 'Shorten the message to fit the 10,000-character limit, including formatting.';
  }

  const minimum = schoolNextMinute(values.timeZone);
  const today = minimum.slice(0, 10);
  const timedMeeting = values.kind === 'Meeting' && !values.allDay;
  const startField = timedMeeting ? 'startTime' : 'startLocal';
  const endField = timedMeeting ? 'endTime' : 'endLocal';
  const dateFields = timedMeeting
    ? ([
        ['meetingDate', 'meeting date', scheduling || Boolean(values.startTime || values.endTime)],
        ['startTime', 'start time', scheduling || Boolean(values.meetingDate)],
        ['endTime', 'end time', scheduling],
      ] as const)
    : ([
        ['startLocal', values.allDay ? 'start date' : 'start date and time', scheduling],
        ['endLocal', values.allDay ? 'end date' : 'end date and time', scheduling],
      ] as const);

  dateFields.forEach(([field, label, required]) => {
    const value = values[field];
    if (value === invalidScheduleDate) errors[field] = `Enter a valid ${label}.`;
    else if (!value && required)
      errors[field] = `Choose ${field === endField ? 'an' : 'a'} ${label}.`;
    else if (value && field !== 'startTime' && field !== 'endTime') {
      if (range && !inScheduleDateRange(value, range))
        errors[field] = 'Choose a date within the academic year.';
      else if (value < (field === 'meetingDate' || values.allDay ? today : minimum))
        errors[field] = `Choose a ${label} in the future.`;
    }
  });

  if (timedMeeting && !errors.meetingDate && values.meetingDate === today) {
    if (values.startLocal && !errors.startTime && values.startLocal < minimum)
      errors.startTime = 'Choose a start time in the future.';
    if (values.endLocal && !errors.endTime && values.endLocal < minimum)
      errors.endTime = 'Choose an end time in the future.';
  }
  if (
    !errors[startField] &&
    !errors[endField] &&
    !errors.meetingDate &&
    values.startLocal &&
    values.endLocal &&
    (values.allDay ? values.endLocal < values.startLocal : values.endLocal <= values.startLocal)
  ) {
    errors[endField] = 'Choose an end after the start.';
  }
  if (
    scheduling &&
    values.roomId &&
    values.locationMode !== 'Online' &&
    (values.allDay ||
      (values.startLocal &&
        values.endLocal &&
        !errors[startField] &&
        !errors[endField] &&
        values.startLocal.slice(0, 10) !== values.endLocal.slice(0, 10)))
  ) {
    errors.venue = 'Choose Other venue for an all-day or overnight schedule.';
  }

  if (values.kind === 'Meeting' && values.repeatEnabled) {
    const repeatError = values.repeat
      ? repeatUntilError(values.repeat, {
          date: values.startLocal || values.meetingDate,
          minDate: today,
          range,
        })
      : 'Choose a repeat frequency and save its settings.';
    if (repeatError) errors.repeatFrequency = repeatError;
  }
  return errors;
}

const scheduleFieldOrder = [
  'kind',
  'title',
  'category',
  'audienceMode',
  'autoGroup.roles',
  'audience',
  'message',
  'meetingDate',
  'startTime',
  'endTime',
  'startLocal',
  'endLocal',
  'repeatFrequency',
  'locationMode',
  'venue',
  'joinLink',
  'channels',
];

function nestedFieldErrors(errors: Record<string, string>) {
  return Object.entries(errors).reduce((result, [key, message]) => setIn(result, key, message), {});
}

export default function SchoolScheduleForm({
  yearId,
  yearLabel,
  dateRange,
  isYearLoading,
  existing,
  calendarDate,
  onClose,
  onSaved,
  backRef,
}: {
  yearId: string;
  yearLabel?: string;
  dateRange?: ScheduleDateRange;
  isYearLoading?: boolean;
  existing?: ScheduleDetail;
  calendarDate?: string;
  onClose: () => void;
  onSaved: (detail: ScheduleDetail) => void;
  backRef?: Ref<(() => void) | null>;
}) {
  const [initial] = useState(() => {
    const source = existing?.seriesForm ? { ...existing, form: existing.seriesForm } : existing;
    const form = initialForm(yearId, source);
    const next = existing?.dates.find((slot) => new Date(slot.start) > new Date());
    if (
      next &&
      existing?.state !== 'Draft' &&
      form.startLocal &&
      form.startLocal.slice(0, 10) < next.key
    ) {
      form.startLocal = localDateField(next.start, form.timeZone, form.allDay);
      form.endLocal = localDateField(next.end, form.timeZone, form.allDay, true);
    }
    if (form.kind === 'Event' && existing?.state === 'Draft') form.repeat = null;
    if (form.repeat?.endMode === 'Never') {
      form.repeat = { ...form.repeat, endMode: 'AcademicYear' };
    }
    const remaining = existing?.remainingUpcoming;
    if (form.repeat?.endMode === 'After' && remaining && remaining > 0) {
      form.repeat = { ...form.repeat, count: remaining };
    }
    if (!existing && calendarDate && `${calendarDate}T09:00` >= schoolNextMinute(form.timeZone)) {
      form.startLocal = `${calendarDate}T09:00`;
      form.endLocal = `${calendarDate}T09:30`;
    }
    return { ...form, ...splitMeetingTiming(form), repeatEnabled: Boolean(form.repeat) };
  });
  const [repeatMode, setRepeatMode] = useState(() =>
    initialRepeatMode(initial.repeat, initial.startLocal)
  );
  const [error, setError] = useState('');
  const [pendingType, setPendingType] = useState<ScheduleKind>();
  const [discard, setDiscard] = useState(false);
  const [review, setReview] = useState<{ data: SchedulePreview; form: ScheduleInput }>();
  const [preview, previewState] = usePreviewSchoolScheduleMutation();
  const [save, saveState] = useSaveSchoolScheduleMutation();
  const [namedVenueSelected, setNamedVenueSelected] = useState(() =>
    Boolean(initial.venue && !initial.roomId)
  );
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const [reviewAttempted, setReviewAttempted] = useState(false);
  const formik = useFormik({
    initialValues: initial,
    validateOnChange: reviewAttempted,
    validateOnBlur: false,
    validate: (current) =>
      nestedFieldErrors(scheduleFieldErrors(current, initial, dateRange, true)),
    onSubmit: () => {},
  });
  const { values, setFieldValue, setValues } = formik;

  const busy = previewState.isLoading || saveState.isLoading;
  const actionsLocked = busy || attachmentUploading;
  const [clock, setClock] = useState(() => schoolNextMinute(initial.timeZone));
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setClock(schoolNextMinute(values.timeZone));
      timer = window.setTimeout(refresh, 60_000 - (Date.now() % 60_000));
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [values.timeZone]);
  const today = clock.slice(0, 10);
  const isTimedMeeting = values.kind === 'Meeting' && !values.allDay;
  const { meetingDate } = values;
  const startTimeMinimum = meetingDate === today ? clock.slice(11, 16) : undefined;
  const afterStart =
    values.startLocal && values.startLocal !== invalidScheduleDate
      ? dayjs(values.startLocal).add(1, 'minute').format('YYYY-MM-DDTHH:mm')
      : undefined;
  const earliestEnd = afterStart && afterStart > clock ? afterStart : clock;
  const endTimeMinimum =
    earliestEnd.slice(0, 10) === meetingDate ? earliestEnd.slice(11, 16) : undefined;
  const academicYearConfirmation = useCommunicationYearGuard(formik.dirty, actionsLocked);
  const closeForm = () => {
    if (actionsLocked) return;
    if (formik.dirty) setDiscard(true);
    else onClose();
  };
  useImperativeHandle(backRef, () => closeForm);
  const scheduled = Boolean(existing && existing.state !== 'Draft');
  const categories = useGetScheduleCategoriesQuery(
    values.kind && values.academicYearId
      ? { academicYearId: values.academicYearId, kind: values.kind }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const defaultCategory = categories.currentData?.find((category) => category.isDefault)?.id;
  const selectedKind = values.kind;
  const initialKind = initial.kind;
  useEffect(() => {
    if (!selectedKind || !defaultCategory || (existing && selectedKind === initialKind)) return;
    setValues((current) => {
      if (current.kind !== selectedKind || current.category) return current;
      return { ...current, category: defaultCategory };
    }, false);
  }, [defaultCategory, existing, initialKind, selectedKind, setValues]);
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
  const inYear = (value?: string) =>
    Boolean(dateRange && value && inScheduleDateRange(value, dateRange));
  const roomDate = isTimedMeeting ? values.meetingDate : values.startLocal?.slice(0, 10);
  const roomLookupDate = inYear(roomDate)
    ? roomDate
    : dateRange && (today < dateRange.minDate ? dateRange.minDate : today);
  const supportsRoom =
    !values.allDay &&
    (!values.startLocal ||
      !values.endLocal ||
      values.startLocal === invalidScheduleDate ||
      values.endLocal === invalidScheduleDate ||
      values.startLocal.slice(0, 10) === values.endLocal.slice(0, 10));
  const rooms = useGetSchoolScheduleRoomsQuery(
    values.kind &&
      values.locationMode !== 'Online' &&
      supportsRoom &&
      roomLookupDate &&
      inYear(roomLookupDate)
      ? { academicYearId: values.academicYearId, localDate: roomLookupDate }
      : skipToken
  );
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setFieldValue(key, value);
    if (!reviewAttempted && formik.errors[key]) formik.setFieldError(key, undefined);
  };
  const fieldError = (field: string) => {
    const message = getIn(formik.errors, field);
    return typeof message === 'string' ? message : undefined;
  };
  const reviewError =
    reviewAttempted && scheduleFieldOrder.some(fieldError)
      ? 'Check the highlighted fields and try again.'
      : '';

  const applyType = (kind: ScheduleKind) => {
    formik.setValues((previous) => {
      const timing = splitMeetingTiming(previous);
      return {
        ...previous,
        kind,
        category: '',
        ...(kind === 'Meeting'
          ? {
              ...timing,
              startLocal: meetingDateTime(timing.meetingDate, timing.startTime),
              endLocal: meetingDateTime(timing.meetingDate, timing.endTime),
            }
          : { repeat: null, repeatEnabled: false }),
        optionalGroup: false,
        people: previous.people.map((person) => ({ ...person, optional: false })),
        responseMode:
          previous.responseMode === 'Registration' ? 'CalendarOnly' : previous.responseMode,
        registrationClosesMinutesBefore: undefined,
        capacity: undefined,
        collectGuests: false,
        maximumGuests: undefined,
        showAs: kind === 'Meeting' ? 'Busy' : 'Free',
      };
    });
    if (kind === 'Event') setRepeatMode('None');
    setReviewAttempted(false);
    formik.setErrors({});
    setPendingType(undefined);
  };
  const changeType = (next: ScheduleKind) => {
    if (values.kind === next) return;
    if (
      (values.category && (existing || values.category !== defaultCategory)) ||
      (next === 'Event' && values.repeat) ||
      values.responseMode === 'Registration' ||
      values.optionalGroup ||
      values.people.some((person) => person.optional)
    )
      setPendingType(next);
    else applyType(next);
  };
  const validateSchedule = (scheduling: boolean) => {
    const errors = scheduleFieldErrors(values, initial, dateRange, scheduling);
    formik.setErrors(nestedFieldErrors(errors));
    const first = scheduleFieldOrder.find((field) => errors[field]);
    if (first) {
      const selector = fieldSelectors[first] || `#schedule-${first}`;
      window.requestAnimationFrame(() => {
        const field = document.querySelector<HTMLElement>(selector);
        const control =
          field?.parentElement?.querySelector<HTMLElement>('[role="spinbutton"]') ?? field;
        control?.scrollIntoView?.({ block: 'nearest' });
        control?.focus({ preventScroll: true });
      });
      return false;
    }
    if (!dateRange && (scheduling || values.startLocal || values.endLocal)) {
      document.getElementById('schedule-year-dates')?.focus();
      return false;
    }
    return true;
  };
  const saveDraft = async () => {
    if (actionsLocked) return;
    setError('');
    setReviewAttempted(false);
    if (!validateSchedule(false)) return;
    try {
      onSaved(
        await save({ form: payload(values, initial), schedule: false, scope: 'Series' }).unwrap()
      );
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };
  const reviewSchedule = async () => {
    if (actionsLocked) return;
    setError('');
    setReviewAttempted(true);
    if (!validateSchedule(true)) return;
    try {
      const form = payload(values, initial);
      setReview({ data: await preview(form).unwrap(), form });
    } catch (failure) {
      setError(scheduleError(failure));
    }
  };

  const confirmSchedule = async () => {
    if (!review) return;
    setError('');
    if (!validateSchedule(true)) {
      setReview(undefined);
      return;
    }
    try {
      const result = await save({
        form: review.form,
        schedule: true,
        audienceVersion: review.data.audienceVersion,
        scope: 'Series',
      }).unwrap();
      onSaved(result);
    } catch (failure) {
      setReview(undefined);
      setError(scheduleError(failure));
    }
  };
  const repeatDate = isTimedMeeting ? meetingDate : values.startLocal;
  const nextMatchingDay =
    isTimedMeeting && values.repeat ? suggestStartDay(values.repeat, repeatDate) : undefined;
  const suggested =
    inYear(nextMatchingDay) && nextMatchingDay! >= today ? nextMatchingDay : undefined;
  const updateMeetingTiming = (change: MeetingTiming, reanchor = false) => {
    setValues((previous) => {
      const timing = {
        meetingDate: previous.meetingDate,
        startTime: previous.startTime,
        endTime: previous.endTime,
        ...change,
      };
      return {
        ...previous,
        ...timing,
        startLocal: meetingDateTime(timing.meetingDate, timing.startTime),
        endLocal: meetingDateTime(timing.meetingDate, timing.endTime),
        repeat:
          reanchor && previous.repeat
            ? repeatAfterStartChange(
                previous.repeat,
                repeatMode,
                previous.meetingDate,
                timing.meetingDate ?? ''
              )
            : previous.repeat,
      };
    });
    if (!reviewAttempted) {
      Object.keys(change).forEach((key) => formik.setFieldError(key, undefined));
    }
  };
  const applySuggestedDate = () => {
    if (suggested && isTimedMeeting) updateMeetingTiming({ meetingDate: suggested });
  };
  const changeStart = (startLocal: string) => {
    setValues((previous) => ({
      ...previous,
      startLocal,
      repeat: previous.repeat
        ? repeatAfterStartChange(previous.repeat, repeatMode, previous.startLocal, startLocal)
        : null,
      endLocal:
        previous.allDay && startLocal !== invalidScheduleDate && !previous.endLocal
          ? startLocal
          : previous.endLocal,
    }));
    if (!reviewAttempted && formik.errors.startLocal) formik.setFieldError('startLocal', undefined);
  };
  const textField = (key: 'title' | 'venue' | 'joinLink', label: string, required = false) => (
    <ShakingTextField error={Boolean(fieldError(key))}>
      <TextField
        id={`schedule-${key}`}
        name={key}
        label={label}
        required={required}
        size="small"
        fullWidth
        value={values[key] ?? ''}
        onChange={(event) => set(key, event.target.value)}
        error={Boolean(fieldError(key))}
        helperText={fieldError(key)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </ShakingTextField>
  );
  return (
    <FormikProvider value={formik}>
      {academicYearConfirmation}
      <Paper
        aria-busy={busy}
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
          <FormBusyRegion
            busy={busy}
            label={previewState.isLoading ? 'Preparing schedule review' : 'Saving schedule'}
          >
            <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
              <FormSectionCard
                title="Basic Information"
                icon={scheduleSections.basic.icon}
                descriptionTooltip="Choose Meeting or Event to show the fields for that type."
                action={
                  values.kind && yearLabel ? (
                    <Typography variant="body2" color="text.secondary">
                      Academic year {yearLabel}
                    </Typography>
                  ) : undefined
                }
              >
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <ShakingTextField error={Boolean(fieldError('kind'))}>
                      <CustomSelect
                        id="schedule-kind"
                        name="kind"
                        label="Type"
                        required
                        size="small"
                        fullWidth
                        options={kindOptions}
                        value={values.kind}
                        disabled={scheduled}
                        error={Boolean(fieldError('kind'))}
                        helperText={fieldError('kind')}
                        onChange={(value) => changeType(value as ScheduleKind)}
                      />
                    </ShakingTextField>
                  </Grid>
                  {values.kind && (
                    <>
                      <Grid size={{ xs: 12, md: 5 }}>{textField('title', 'Title', true)}</Grid>
                      <Grid size={{ xs: 12, md: 4 }}>
                        <ShakingTextField error={Boolean(fieldError('category'))}>
                          {categories.isFetching && !categories.currentData ? (
                            <Skeleton
                              role="status"
                              aria-label={`Loading ${values.kind.toLowerCase()} types`}
                              variant="rounded"
                              height={40}
                            />
                          ) : (
                            <CustomSelect
                              id="schedule-category"
                              name="category"
                              required
                              size="small"
                              fullWidth
                              label={`${values.kind} type`}
                              options={[
                                ...(values.category &&
                                !categories.currentData?.some((item) => item.id === values.category)
                                  ? [{ value: values.category, label: 'Saved type' }]
                                  : []),
                                ...(categories.currentData ?? []).map((item) => ({
                                  value: item.id,
                                  label: item.name,
                                })),
                              ]}
                              value={values.category ?? ''}
                              onChange={(value) => set('category', String(value))}
                              error={Boolean(fieldError('category') || categories.isError)}
                              helperText={
                                fieldError('category') ??
                                (categories.isError
                                  ? `Could not load ${values.kind.toLowerCase()} types.`
                                  : categories.currentData?.length === 0
                                    ? `Add or restore an active ${values.kind.toLowerCase()} type in Communication settings.`
                                    : undefined)
                              }
                            />
                          )}
                        </ShakingTextField>
                      </Grid>
                    </>
                  )}
                </Grid>
              </FormSectionCard>
              {values.kind && (
                <>
                  <AudienceSection
                    academicYearId={values.academicYearId}
                    groupOptional={values.people.length > 0}
                    boardBesideRecipients
                    hideModeErrorText
                    showFieldGuidance={false}
                    showValidationErrors={reviewAttempted}
                    skeletonLoading
                    descriptionTooltip="Choose who should receive this invitation."
                  >
                    {values.people.length > 0 && (
                      <Alert
                        severity="info"
                        action={
                          <Button color="inherit" size="small" onClick={() => set('people', [])}>
                            Remove individual invitees
                          </Button>
                        }
                      >
                        This entry has {values.people.length} saved individual invitees.
                      </Alert>
                    )}
                  </AudienceSection>
                  <FormSectionCard
                    title="Message"
                    icon={scheduleSections.details.icon}
                    descriptionTooltip="Share the description, agenda or programme, and supporting files with invitees."
                  >
                    <Grid container spacing={2}>
                      <Grid size={12}>
                        <FormControl fullWidth error={Boolean(fieldError('message'))}>
                          <FormLabel id="schedule-message-label" sx={{ mb: 1 }}>
                            {values.kind === 'Meeting'
                              ? 'Description and agenda'
                              : 'Description and programme'}
                          </FormLabel>
                          <Editor
                            basicFormatting
                            sx={{ minHeight: 128, '& .tiptap': { minHeight: 80 } }}
                            editable={!busy}
                            value={values.message}
                            error={Boolean(fieldError('message'))}
                            onChange={(value) => set('message', value)}
                            placeholder={
                              values.kind === 'Meeting'
                                ? 'Add meeting details and agenda'
                                : 'Add event details and programme'
                            }
                            editorProps={{
                              attributes: {
                                role: 'textbox',
                                'aria-labelledby': 'schedule-message-label',
                                'aria-multiline': 'true',
                                ...(fieldError('message')
                                  ? { 'aria-describedby': 'schedule-message-error' }
                                  : {}),
                              },
                            }}
                          />
                          {fieldError('message') && (
                            <FormHelperText id="schedule-message-error">
                              {fieldError('message')}
                            </FormHelperText>
                          )}
                        </FormControl>
                      </Grid>
                      <Grid size={12}>
                        <FormLabel component="div" id="schedule-attachments-label" sx={{ mb: 1 }}>
                          Attachments
                        </FormLabel>
                        <ScheduleAttachments
                          id={values.id}
                          labelId="schedule-attachments-label"
                          academicYearId={values.academicYearId}
                          attachments={values.attachments}
                          disabled={busy}
                          onUploadingChange={setAttachmentUploading}
                          onChange={(attachments) => set('attachments', attachments)}
                        />
                      </Grid>
                    </Grid>
                  </FormSectionCard>
                  <FormSectionCard
                    title={scheduleSections.time.title}
                    icon={scheduleSections.time.icon}
                    descriptionTooltip={
                      values.kind === 'Meeting'
                        ? 'Choose the meeting date, times, and any repeat pattern.'
                        : 'Choose when the event starts and ends.'
                    }
                  >
                    {!dateRange && (
                      <Alert
                        id="schedule-year-dates"
                        tabIndex={-1}
                        severity={isYearLoading ? 'info' : 'error'}
                      >
                        {isYearLoading
                          ? 'Loading academic year dates…'
                          : 'Academic year dates are unavailable.'}
                      </Alert>
                    )}
                    <Grid container spacing={2}>
                      {isTimedMeeting ? (
                        <>
                          <Grid size={meetingField}>
                            <ScheduleDateField
                              id="schedule-meetingDate"
                              label="Meeting date"
                              dateOnly
                              range={dateRange}
                              minDate={today}
                              value={meetingDate}
                              onChange={(date) => updateMeetingTiming({ meetingDate: date }, true)}
                              error={fieldError('meetingDate')}
                            />
                          </Grid>
                          <Grid size={meetingField}>
                            <ScheduleDateField
                              id="schedule-startTime"
                              label="Start time"
                              timeOnly
                              range={dateRange}
                              minimum={startTimeMinimum}
                              disabled={!inYear(meetingDate) || meetingDate! < today}
                              value={values.startTime}
                              onChange={(time) => updateMeetingTiming({ startTime: time })}
                              error={fieldError('startTime')}
                            />
                          </Grid>
                          <Grid size={meetingField}>
                            <ScheduleDateField
                              id="schedule-endTime"
                              label="End time"
                              timeOnly
                              range={dateRange}
                              minimum={endTimeMinimum}
                              disabled={
                                !inYear(meetingDate) ||
                                meetingDate! < today ||
                                Boolean(afterStart && afterStart.slice(0, 10) > meetingDate!)
                              }
                              value={values.endTime}
                              onChange={(time) => updateMeetingTiming({ endTime: time })}
                              error={fieldError('endTime')}
                            />
                          </Grid>
                        </>
                      ) : (
                        <>
                          <Grid size={half}>
                            <ScheduleDateField
                              id="schedule-startLocal"
                              label={values.allDay ? 'Start date' : 'Start date and time'}
                              range={dateRange}
                              dateOnly={values.allDay}
                              minDate={today}
                              minimum={values.allDay ? today : clock}
                              value={values.startLocal}
                              onChange={changeStart}
                              error={fieldError('startLocal')}
                            />
                          </Grid>
                          <Grid size={half}>
                            <ScheduleDateField
                              id="schedule-endLocal"
                              label={values.allDay ? 'End date' : 'End date and time'}
                              range={dateRange}
                              minDate={
                                values.allDay && inYear(values.startLocal)
                                  ? values.startLocal
                                  : earliestEnd.slice(0, 10)
                              }
                              minimum={values.allDay ? today : earliestEnd}
                              dateOnly={values.allDay}
                              value={values.endLocal}
                              onChange={(value) => set('endLocal', value)}
                              error={fieldError('endLocal')}
                            />
                          </Grid>
                        </>
                      )}
                    </Grid>
                    {values.kind === 'Meeting' && (
                      <ScheduleRepeatFields
                        value={values.repeat}
                        mode={repeatMode}
                        enabled={values.repeatEnabled}
                        dates={{ date: repeatDate, range: dateRange, minDate: today }}
                        error={fieldError('repeatFrequency')}
                        onEnable={() => set('repeatEnabled', true)}
                        onChange={(rule, mode) => {
                          setValues((previous) => ({
                            ...previous,
                            repeat: rule,
                            repeatEnabled: Boolean(rule),
                          }));
                          if (!reviewAttempted) formik.setFieldError('repeatFrequency', undefined);
                          setRepeatMode(mode);
                        }}
                      />
                    )}
                    {suggested && values.endLocal !== invalidScheduleDate && (
                      <Alert
                        severity="info"
                        action={<Button onClick={applySuggestedDate}>Use date</Button>}
                      >
                        The next date matching this pattern is {suggested}.
                      </Alert>
                    )}
                  </FormSectionCard>
                  <FormSectionCard
                    title={scheduleSections.location.title}
                    icon={scheduleSections.location.icon}
                    descriptionTooltip="Choose whether invitees attend in person, online, or both."
                  >
                    <Grid container spacing={2}>
                      <Grid size={locationFields}>
                        <ShakingTextField error={Boolean(fieldError('locationMode'))}>
                          <CustomSelect
                            id="schedule-locationMode"
                            name="locationMode"
                            required
                            fullWidth
                            size="small"
                            label="Location mode"
                            options={locationOptions}
                            value={values.locationMode}
                            error={Boolean(fieldError('locationMode'))}
                            helperText={fieldError('locationMode')}
                            onChange={(value) =>
                              set('locationMode', value as ScheduleInput['locationMode'])
                            }
                          />
                        </ShakingTextField>
                      </Grid>
                      {values.locationMode !== 'Online' && (
                        <>
                          <Grid size={locationFields}>
                            <ShakingTextField
                              error={!namedVenueSelected && Boolean(fieldError('venue'))}
                            >
                              <CustomSelect
                                id={namedVenueSelected ? 'schedule-venue-choice' : 'schedule-venue'}
                                name="venueChoice"
                                fullWidth
                                required
                                size="small"
                                label="Venue"
                                value={values.roomId ?? (namedVenueSelected ? namedVenue : '')}
                                isLoading={rooms.isFetching && !rooms.currentData}
                                error={
                                  (!namedVenueSelected && Boolean(fieldError('venue'))) ||
                                  rooms.isError
                                }
                                helperText={
                                  (!namedVenueSelected && fieldError('venue')) ||
                                  (rooms.isError
                                    ? 'Rooms could not be loaded. You can enter another venue.'
                                    : undefined)
                                }
                                options={[
                                  ...(values.roomId &&
                                  !rooms.currentData?.some((item) => item.id === values.roomId)
                                    ? [
                                        {
                                          value: values.roomId,
                                          label: values.venue || 'Saved room',
                                        },
                                      ]
                                    : []),
                                  ...(rooms.currentData ?? []).map((room) => ({
                                    value: room.id,
                                    label: room.name,
                                  })),
                                  { value: namedVenue, label: 'Other venue' },
                                ]}
                                onChange={(value) => {
                                  const other = value === namedVenue;
                                  const room = rooms.currentData?.find((item) => item.id === value);
                                  setNamedVenueSelected(other);
                                  setValues((previous) => ({
                                    ...previous,
                                    roomId: other ? undefined : String(value),
                                    venue:
                                      other && previous.roomId
                                        ? ''
                                        : (room?.name ?? previous.venue),
                                  }));
                                }}
                              />
                            </ShakingTextField>
                          </Grid>
                          {namedVenueSelected && (
                            <Grid size={locationFields}>
                              {textField('venue', 'Venue name', true)}
                            </Grid>
                          )}
                        </>
                      )}
                      {values.locationMode !== 'InPerson' && (
                        <Grid size={locationFields}>
                          {textField('joinLink', 'Online join link', true)}
                        </Grid>
                      )}
                    </Grid>
                  </FormSectionCard>
                  <CommunicationChannelChoices
                    descriptionTooltip="Email uses the invitees’ saved email addresses. Review the schedule to check how many recipients Email can reach."
                    loading={channels.isFetching}
                    loadError={channels.isError}
                    empty={configuredChannels.length === 0 && Boolean(channels.currentData)}
                    retry={channels.refetch}
                    required
                    error={fieldError('channels')}
                    name="schedule-channels"
                    choices={channelOptions.map(({ id, label }) => {
                      const channel = Number(id);
                      const checked = values.channels.includes(channel);
                      return {
                        id,
                        label,
                        checked,
                        onChange: () =>
                          setValues((previous) => {
                            const selection = checked
                              ? previous.channels.filter((item) => item !== channel)
                              : [...previous.channels, channel];
                            return {
                              ...previous,
                              channels: selection,
                              reminders: selection.length ? previous.reminders : [],
                            };
                          }),
                      };
                    })}
                  />
                  {values.channels.includes(CommunicationChannelType.InApp) && !values.private && (
                    <ChannelFormatPanel
                      schedule
                      channels={['In-App']}
                      formats={values.inboxFormat ? [values.inboxFormat] : []}
                      title={values.title}
                      description={values.message}
                      link={values.locationMode === 'InPerson' ? '' : (values.joinLink ?? '')}
                      startDate={
                        values.startLocal
                          ? dayjs(values.startLocal).format('DD/MM/YYYY HH:mm')
                          : null
                      }
                      endDate={
                        values.endLocal ? dayjs(values.endLocal).format('DD/MM/YYYY HH:mm') : null
                      }
                      disabled={busy}
                      onFormatChange={(_, changes) =>
                        setValues((previous) => ({
                          ...previous,
                          inboxFormat: changes
                            ? {
                                ...previous.inboxFormat,
                                ...changes,
                                channel: CommunicationChannelType.InApp,
                              }
                            : null,
                        }))
                      }
                    />
                  )}
                </>
              )}
            </Stack>
          </FormBusyRegion>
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
          {(error || reviewError) && (
            <Alert severity="error" sx={{ width: 1, mb: 0.5 }}>
              {error || reviewError}
            </Alert>
          )}
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            disabled={actionsLocked}
            onClick={closeForm}
          >
            Cancel
          </Button>
          {values.kind && !scheduled && (
            <Button
              size="small"
              color="inherit"
              disabled={actionsLocked}
              loading={saveState.isLoading && !review}
              loadingPosition="start"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              onClick={saveDraft}
            >
              Save draft
            </Button>
          )}
          <Button
            size="small"
            color="inherit"
            disabled={actionsLocked}
            loading={previewState.isLoading}
            loadingPosition="start"
            variant="contained"
            startIcon={<Iconify icon={GlobalIcons.calendar} />}
            onClick={reviewSchedule}
          >
            {scheduled ? 'Review changes' : 'Review & schedule'}
          </Button>
        </Stack>
      </Paper>
      <ConfirmDialog
        open={Boolean(pendingType)}
        onClose={() => setPendingType(undefined)}
        title="Change type?"
        content={
          pendingType === 'Event' && values.repeat
            ? 'Changing to Event will clear the repeat pattern and category. The message and audience will carry over.'
            : 'Changing type will reset the category and any saved registration settings and attendee roles. The message and audience will carry over.'
        }
        action={
          <Button variant="contained" onClick={() => pendingType && applyType(pendingType)}>
            Change type
          </Button>
        }
      />
      {discard && renderUnsavedConfirmation(() => setDiscard(false), onClose)}
      {review && (
        <ScheduleReviewDialog
          form={review.form}
          preview={review.data}
          scheduled={scheduled}
          saving={saveState.isLoading}
          onClose={() => setReview(undefined)}
          onConfirm={confirmSchedule}
        />
      )}
    </FormikProvider>
  );
}
