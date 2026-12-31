import dayjs from 'dayjs';

import { writeSchedule } from './event-fields';

export const isMeetingEventTypeName = (typeName?: string | null) => {
  const normalized = typeName?.trim().toLowerCase();
  return normalized === 'meeting' || normalized === 'meeting event';
};

export const resolveMeetingEventType = (typeName?: string | null, isMeeting?: boolean) =>
  isMeeting ?? isMeetingEventTypeName(typeName);

export const serializeFileValue = (value: unknown): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof File !== 'undefined' && value instanceof File) return '';
  if (typeof value === 'object' && 'url' in value && typeof value.url === 'string')
    return value.url;
  return '';
};

const toIsoStringOrUndefined = (value: dayjs.ConfigType) =>
  value && dayjs(value).isValid() ? dayjs(value).toISOString() : undefined;

const toDateStringOrUndefined = (value: dayjs.ConfigType) =>
  value && dayjs(value).isValid() ? dayjs(value).format('YYYY-MM-DD') : undefined;

const toTimeString = (value: dayjs.Dayjs | null) =>
  value && dayjs(value).isValid() ? dayjs(value).format('HH:mm') : undefined;

type EventForm = ReturnType<typeof import('./getEventInitialValues').getEventInitialValues>;

export const buildEventPayload = (
  values: Omit<EventForm, 'isMeeting'> & { isMeeting?: boolean },
  academicYearId: string
) => {
  const isMeetingEvent = resolveMeetingEventType(values.typeName, values.isMeeting);
  const fields = {
    academicYearId,
    title: values.title,
    eventTypeId: values.type,
    description: values.description,
    poster: serializeFileValue(values.attachment),
    mode: values.eventMode === 'online' ? 0 : 1,
    venue: (values.eventMode === 'online' ? values.onlineLink : values.venue)?.trim(),
    isRecurring: isMeetingEvent && values.isRecurring,
    startTime: toTimeString(isMeetingEvent ? values.startTime : values.startDate),
    endTime: toTimeString(isMeetingEvent ? values.endTime : values.endDate),
    audienceIds: values.audience,
  };

  const payload: typeof fields & {
    recurrenceJson?: string;
    meetingDate?: string;
    startDate?: string;
    endDate?: string;
  } = fields;
  if (payload.isRecurring) payload.recurrenceJson = writeSchedule(values);

  if (isMeetingEvent) {
    payload.meetingDate = toDateStringOrUndefined(values.meetingDate);
  } else {
    payload.startDate = toIsoStringOrUndefined(values.startDate);
    payload.endDate = toIsoStringOrUndefined(values.endDate);
  }

  (Object.keys(payload) as (keyof typeof payload)[]).forEach(
    (key) => payload[key] === undefined && delete payload[key]
  );

  return payload;
};
