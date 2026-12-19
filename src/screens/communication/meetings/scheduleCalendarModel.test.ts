import type { ScheduleCalendarItem } from 'src/redux/communication/schoolScheduleApi';

import { describe, expect, it, vi } from 'vitest';

import { scheduleActions } from './scheduleActions';
import {
  calendarEventDates,
  calendarOccurrenceId,
  calendarVisibleRange,
  isCalendarResponse,
} from './scheduleCalendarModel';

const meeting: ScheduleCalendarItem = {
  id: 'meeting',
  title: 'Staff coordination',
  kind: 'Meeting',
  state: 'Scheduled',
  recurring: true,
  canManage: true,
  version: '1',
  invitees: 12,
  location: 'Staff room',
  timeZone: 'Asia/Kolkata',
  allDay: false,
  date: { key: '2026-12-21', start: '2026-12-21T03:30:00Z', end: '2026-12-21T04:30:00Z' },
};

describe('meeting calendar dates', () => {
  it('rejects a legacy calendar response without status and authorization metadata', () => {
    expect(isCalendarResponse([meeting])).toBe(true);
    expect(
      isCalendarResponse([
        {
          id: meeting.id,
          title: meeting.title,
          kind: meeting.kind,
          allDay: meeting.allDay,
          date: meeting.date,
        },
      ])
    ).toBe(false);
  });
  it('uses school-local time for timed grid events with stable recurring occurrence IDs', () => {
    const edited = {
      ...meeting,
      date: { ...meeting.date, start: '2026-12-22T03:30:00Z', end: '2026-12-22T04:30:00Z' },
    };
    expect(calendarOccurrenceId(edited)).toBe('meeting:2026-12-21');
    expect(
      calendarOccurrenceId({ ...meeting, date: { ...meeting.date, key: '2026-12-28' } })
    ).not.toBe(calendarOccurrenceId(meeting));
    expect(calendarEventDates(edited)).toEqual({
      start: '2026-12-22T09:00:00',
      end: '2026-12-22T10:00:00',
    });
  });

  it('preserves an all-day event’s exclusive local end date', () => {
    expect(
      calendarEventDates({
        ...meeting,
        allDay: true,
        kind: 'Event',
        date: { key: '2026-12-21', start: '2026-12-20T18:30:00Z', end: '2026-12-22T18:30:00Z' },
      })
    ).toEqual({ start: '2026-12-21', end: '2026-12-23' });
  });

  it('requests the whole visible range using the school’s exclusive local midnight boundaries', () => {
    expect(calendarVisibleRange('2026-11-29T00:00:00-08:00', '2027-01-10T00:00:00-08:00')).toEqual({
      from: '2026-11-28T18:30:00.000Z',
      to: '2027-01-09T18:30:00.000Z',
    });
  });
});

describe('meeting calendar actions', () => {
  it('edits the schedule series and keeps the selected occurrence key for cancellation', () => {
    const onAction = vi.fn();
    const actions = scheduleActions(meeting, onAction, undefined, meeting.date.key);
    expect(actions.map((action) => action.label)).toEqual(['Edit', 'Cancel schedule']);
    actions[0].onClick?.();
    actions[1].onClick?.();
    expect(onAction.mock.calls).toEqual([
      [meeting, 'edit', undefined],
      [meeting, 'cancel', meeting.date.key],
    ]);
  });

  it('respects permission and status restrictions', () => {
    expect(scheduleActions({ ...meeting, canManage: false }, vi.fn())).toEqual([]);
    expect(
      scheduleActions({ ...meeting, state: 'Draft' }, vi.fn()).map((action) => action.label)
    ).toEqual(['Edit', 'Delete draft']);
    for (const state of ['Ongoing', 'Completed', 'Cancelled'] as const) {
      expect(scheduleActions({ ...meeting, state }, vi.fn())).toEqual([]);
    }
    expect(
      scheduleActions({ ...meeting, kind: 'Event', state: 'Completed' }, vi.fn()).map(
        (action) => action.label
      )
    ).toEqual(['Upload event photos']);
  });
});
