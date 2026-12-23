import dayjs from 'dayjs';
import { it, expect } from 'vitest';

import { posterPath } from './event-fields';
import { buildEventPayload } from './buildEventPayload';
import { getEventInitialValues } from './getEventInitialValues';
import { eventAnnouncementValidationSchema } from './getValidationEventSchema';

import type { IEventAnnouncement } from '../type';

const year = { id: 'year', startDate: '2026-04-01', endDate: '2027-03-31' };
const values = {
  ...getEventInitialValues(null, year),
  title: 'Planning',
  audience: ['staff'],
  type: 'meeting',
  eventMode: 'online',
  onlineLink: 'https://school.example/room',
  isMeeting: false,
  startDate: dayjs('2026-12-25T13:00'),
  endDate: dayjs('2026-12-25T14:00'),
};
const valid = (input: unknown) => eventAnnouncementValidationSchema(year).isValidSync(input);
const reopen = (input: typeof values, isMeeting = false) =>
  getEventInitialValues(
    {
      ...buildEventPayload(input, year.id),
      eventType: { isMeeting, name: isMeeting ? 'Meeting' : 'Activity' },
    } as IEventAnnouncement,
    year
  );

it('retains the online venue and clears stale physical addresses', () => {
  expect(buildEventPayload({ ...values, venue: 'Old address' }, year.id).venue).toBe(
    values.onlineLink
  );
  const reopened = reopen(values);
  expect(reopened.onlineLink).toBe(values.onlineLink);
  expect(reopened.venue).toBe('');
  expect(valid(reopened)).toBe(true);
  expect(valid({ ...values, onlineLink: 'data:text/plain,invalid' })).toBe(false);
  expect(valid({ ...values, onlineLink: 'https://user:pass@school.example/room' })).toBe(false);
});
it.each(['12:00', '13:00'])(
  'rejects nonpositive ordinary event and meeting durations ending %s',
  (clock) => {
    const end = dayjs(`2026-12-25T${clock}`);
    expect(valid({ ...values, endDate: end })).toBe(false);
    expect(valid({ ...values, isMeeting: true, startTime: values.startDate, endTime: end })).toBe(
      false
    );
  }
);
it('permits an overnight activity', () => {
  expect(valid({ ...values, endDate: dayjs('2026-12-26T08:00') })).toBe(true);
});
it('rejects incomplete clocks and fractional repeat intervals', () => {
  const single = { ...values, isMeeting: true, startTime: values.startDate, endTime: values.endDate };
  expect(valid({ ...single, endTime: dayjs('') })).toBe(false);
  expect(valid({ ...single, startTime: dayjs('') })).toBe(false);
  const recurring = {
    ...single,
    meetingDate: values.startDate,
    isRecurring: true,
    repeatFrequency: 'Custom',
    customInterval: 'days',
    customIntervalCount: 1,
    repeatUntil: dayjs('2027-01-28'),
  };
  expect(valid(recurring)).toBe(true);
  expect(valid({ ...recurring, customIntervalCount: 1.5 })).toBe(false);
  expect(valid({ ...recurring, repeatUntil: dayjs('2026-12-01') })).toBe(false);
});
it('reopens old UTC date-picker timestamps on the original India school day', () => {
  const edit = getEventInitialValues(
    {
      ...buildEventPayload(values, year.id),
      isRecurring: true,
      meetingDate: '2026-12-23',
      eventType: { isMeeting: true },
      recurrenceJson: JSON.stringify({
        repeatFrequency: 'Weekly',
        customDays: ['Wednesday'],
        repeatUntil: '2026-12-29T18:30:00.000Z',
      }),
    },
    year
  );
  expect(edit.repeatUntil?.format('YYYY-MM-DD')).toBe('2026-12-30');
  expect(JSON.parse(buildEventPayload(edit, year.id).recurrenceJson).repeatUntil).toBe('2026-12-30');
});
it('rejects empty and unsupported new files and allows clearing a saved poster', () => {
  expect(valid({ ...values, attachment: new File([], 'school.png', { type: 'image/png' }) })).toBe(false);
  expect(valid({ ...values, attachment: new File(['x'], 'file.txt', { type: 'text/plain' }) })).toBe(false);
  expect(buildEventPayload({ ...values, attachment: null }, year.id).poster).toBe('');
});
it.each(['Weekly', 'Monthly'])(
  'restores simple %s from the written meeting date',
  (repeatFrequency) => {
    const restored = getEventInitialValues(
      {
        meetingDate: '2026-12-23T00:00:00+14:00',
        isRecurring: true,
        recurrenceJson: JSON.stringify({ repeatFrequency, repeatUntil: '2027-01-30' }),
      } as IEventAnnouncement,
      year
    );
    const expected =
      repeatFrequency === 'Weekly'
        ? { customDays: ['Wednesday'] }
        : { monthlyOption: 'onDay', onDay: 23 };
    expect(restored).toMatchObject(expected);
  }
);
it.each(['Weekly', 'Custom'])('restores %s recurrence on edit', (repeatFrequency) => {
  const meeting = {
    ...values,
    isMeeting: true,
    isRecurring: true,
    meetingDate: values.startDate,
    startTime: values.startDate,
    endTime: values.endDate,
    repeatFrequency,
    customInterval: 'weeks',
    customIntervalCount: 2,
    customDays: ['Monday', 'Thursday'],
    repeatUntil: dayjs('2027-01-28'),
  };
  const saved = buildEventPayload(meeting, year.id);
  expect(JSON.parse(saved.recurrenceJson)).toMatchObject({
    repeatFrequency,
    repeatUntil: '2027-01-28',
  });
  const reopened = reopen(meeting, true);
  expect(reopened).toMatchObject({
    repeatFrequency,
    customInterval: 'weeks',
    customIntervalCount: 2,
    customDays: meeting.customDays,
  });
  expect(reopened.repeatUntil?.format('YYYY-MM-DD')).toBe('2027-01-28');
  expect(valid(reopened)).toBe(true);
});
it('keeps an existing poster reference without requiring local file metadata', () => {
  const stored = getEventInitialValues(
    { ...buildEventPayload(values, year.id), poster: 'school.png' } as IEventAnnouncement,
    year
  );
  expect(valid(stored)).toBe(true);
  expect(buildEventPayload(stored, year.id).poster).toBe('school.png');
  expect(posterPath('school.png')).toBe('/api/files/school.png');
  expect(posterPath('/api/files/school%20poster.png')).toBe('/api/files/school%20poster.png');
  expect(() => posterPath('/api/files/../other')).toThrow();
  expect(() => posterPath('/api/files/%2e%2e')).toThrow();
});

it.each(['https://example.test/image.png', 'data:text/plain,test', '/api/files/%2e%2e'])(
  'does not expose an unsafe old poster to upload previews: %s',
  (poster) => {
    const edit = getEventInitialValues({ ...buildEventPayload(values, year.id), poster }, year);
    expect(edit.attachment).toBeNull();
  }
);
