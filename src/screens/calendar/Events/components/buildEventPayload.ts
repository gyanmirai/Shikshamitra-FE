import dayjs from 'dayjs';

import { writeSchedule } from './event-fields';

export const isMeetingEventTypeName = (typeName?: string | null) => {
  const normalized = typeName?.trim().toLowerCase();
  return normalized === 'meeting' || normalized === 'meeting event';
};

export const resolveMeetingEventType = (typeName?: string | null, isMeeting?: boolean) =>
  isMeeting ?? isMeetingEventTypeName(typeName);

export const serializeFileValue = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof File !== 'undefined' && value instanceof File) return '';
  if (value.url) return value.url;
  return '';
};

const toIsoStringOrUndefined = (value: any) =>
  value && dayjs(value).isValid() ? dayjs(value).toISOString() : undefined;

const toDateStringOrUndefined = (value: any) =>
  value && dayjs(value).isValid() ? dayjs(value).format('YYYY-MM-DD') : undefined;

const toTimeString = (value: dayjs.Dayjs | null) =>
  value && dayjs(value).isValid() ? dayjs(value).format('HH:mm') : undefined;

export const buildEventPayload = (values: any, academicYearId: string) => {
  const isMeetingEvent = resolveMeetingEventType(values.typeName, values.isMeeting);
  const payload: any = {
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

  if (payload.isRecurring) payload.recurrenceJson = writeSchedule(values);

  if (isMeetingEvent) {
    payload.meetingDate = toDateStringOrUndefined(values.meetingDate);
  } else {
    payload.startDate = toIsoStringOrUndefined(values.startDate);
    payload.endDate = toIsoStringOrUndefined(values.endDate);
  }

  Object.keys(payload).forEach((key) => payload[key] === undefined && delete payload[key]);

  return payload;
};
