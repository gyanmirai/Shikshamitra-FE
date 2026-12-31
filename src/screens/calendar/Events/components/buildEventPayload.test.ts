import dayjs from 'dayjs';
import { it, expect, describe } from 'vitest';

import { getEventInitialValues } from './getEventInitialValues';
import { eventAnnouncementValidationSchema } from './getValidationEventSchema';
import { buildEventPayload, isMeetingEventTypeName } from './buildEventPayload';

const year = { startDate: '2026-04-01', endDate: '2027-03-31' };
const baseValues = {
  ...getEventInitialValues(null, year),
  isMeeting: undefined,
  title: 'Annual Day',
  type: 'event-type-1',
  description: 'Description',
  attachment: null,
  eventMode: 'offline',
  venue: 'Auditorium',
  isRecurring: false,
  startTime: dayjs('2026-06-10T09:00:00Z'),
  endTime: dayjs('2026-06-10T10:00:00Z'),
  audience: ['group-1'],
};

describe('buildEventPayload', () => {
  it('recognizes both UI and backend meeting event names', () => {
    expect(isMeetingEventTypeName('Meeting')).toBe(true);
    expect(isMeetingEventTypeName('Meeting Event')).toBe(true);
    expect(isMeetingEventTypeName('Annual Event')).toBe(false);
  });

  it('sends only meetingDate for backend meeting events', () => {
    const payload = buildEventPayload(
      {
        ...baseValues,
        typeName: 'Meeting Event',
        meetingDate: dayjs('2026-06-15'),
        startDate: dayjs('2026-06-01'),
        endDate: dayjs('2026-06-02'),
      },
      'academic-year-1'
    );

    expect(payload.meetingDate).toBe('2026-06-15');
    expect(payload.startDate).toBeUndefined();
    expect(payload.endDate).toBeUndefined();
  });

  it('accepts one-off meetings with just the visible date and time controls', async () => {
    const values = {
      ...baseValues,
      isMeeting: true,
      meetingDate: dayjs('2026-06-15'),
      startTime: dayjs('2026-06-15T08:05'),
      endTime: dayjs('2026-06-15T09:45'),
    };
    const schema = eventAnnouncementValidationSchema(year);
    await schema.validate(values);
    expect(buildEventPayload(values, 'year')).toMatchObject({
      meetingDate: '2026-06-15',
      startTime: '08:05',
      endTime: '09:45',
    });
    await expect(schema.validate({ ...values, endTime: null })).rejects.toThrow('End Time');
  });

  it('keeps the written day and single-digit hour when editing a saved meeting', () => {
    const values = getEventInitialValues(
      {
        meetingDate: '2026-06-15T00:00:00Z',
        startTime: '9:00',
        endTime: '10:00',
        eventType: { isMeeting: true },
      },
      {}
    );
    expect(buildEventPayload(values, 'year')).toMatchObject({
      meetingDate: '2026-06-15',
      startTime: '09:00',
      endTime: '10:00',
    });
  });

  it('keeps the separate clocks when editing a date-only ordinary event', () => {
    const values = getEventInitialValues(
      {
        startDate: '2026-06-15T00:00:00Z',
        endDate: '2026-06-16T00:00:00Z',
        startTime: '9:00',
        endTime: '10:00',
        eventType: { isMeeting: false },
      },
      {}
    );
    expect(buildEventPayload(values, 'year')).toMatchObject({
      startDate: dayjs('2026-06-15T09:00').toISOString(),
      endDate: dayjs('2026-06-16T10:00').toISOString(),
      startTime: '09:00',
      endTime: '10:00',
    });
  });

  it('preserves meeting dates after the event type is renamed', () => {
    const payload = buildEventPayload(
      {
        ...baseValues,
        typeName: 'Staff briefing',
        isMeeting: true,
        meetingDate: dayjs('2026-06-15'),
      },
      'academic-year-1'
    );

    expect(payload.meetingDate).toBe('2026-06-15');
    expect(payload.startDate).toBeUndefined();
  });

  it('respects the explicit flag for an ordinary event even when its display name is Meeting', () => {
    const payload = buildEventPayload(
      {
        ...baseValues,
        typeName: 'Meeting',
        isMeeting: false,
        startDate: dayjs('2026-06-15T09:00:00Z'),
      },
      'academic-year-1'
    );

    expect(payload.meetingDate).toBeUndefined();
    expect(payload.startDate).toBe('2026-06-15T09:00:00.000Z');
  });

  it.each([true, false])('uses the selected range for ordinary event clocks (edit %s)', (edit) => {
    const startDate = dayjs('2026-06-15T11:15');
    const endDate = dayjs('2026-06-15T12:30');
    const payload = buildEventPayload(
      {
        ...baseValues,
        isMeeting: false,
        startDate,
        endDate,
        startTime: edit ? baseValues.startTime : null,
        endTime: edit ? baseValues.endTime : null,
      },
      'year'
    );
    expect(payload).toMatchObject({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      startTime: '11:15',
      endTime: '12:30',
    });
  });

  it('sends date range and omits meetingDate for normal events', () => {
    const payload = buildEventPayload(
      {
        ...baseValues,
        typeName: 'Annual Event',
        meetingDate: dayjs('2026-06-15'),
        startDate: dayjs('2026-06-01T09:00:00Z'),
        endDate: dayjs('2026-06-02T10:00:00Z'),
      },
      'academic-year-1'
    );

    expect(payload.meetingDate).toBeUndefined();
    expect(payload.startDate).toBe(dayjs('2026-06-01T09:00:00Z').toISOString());
    expect(payload.endDate).toBe(dayjs('2026-06-02T10:00:00Z').toISOString());
  });
});
