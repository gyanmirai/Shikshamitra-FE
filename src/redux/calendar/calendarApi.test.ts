import dayjs from 'dayjs';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';

import { calendarRowId, calendarModuleApi } from './calendarApi';

const transport = vi.hoisted(() => ({
  request: vi.fn(),
  revision: 1,
  owner: 'school:staff',
}));

vi.mock('../service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  const { tagTypes } = await import('../tagTypes');
  return {
    api: createApi({
      tagTypes,
      baseQuery: transport.request,
      endpoints: () => ({}),
    }),
  };
});

vi.mock('../session-cache', () => ({
  getAuthSessionCacheRevision: () => transport.revision,
  isAuthSessionOwnerCurrent: (revision: number, owner: string) =>
    revision === transport.revision && owner === transport.owner,
}));

const store = configureStore({
  reducer: { api: calendarModuleApi.reducer },
  middleware: (defaults) => defaults().concat(calendarModuleApi.middleware),
});
const query = calendarModuleApi.endpoints.getCalendarView;
const args = { academicYearId: 'year', owner: 'school:staff' };
const event = (id: string) => ({ id, calendarItemType: 0 });
const page = (totalCount: number, ...ids: string[]) => ({
  data: { totalCount, items: ids.map(event) },
});

beforeEach(() => {
  transport.request.mockReset();
  transport.revision = 1;
  transport.owner = args.owner;
});
afterEach(() => {
  store.dispatch(calendarModuleApi.util.resetApiState());
});

it('loads every authorized page and never sends owner or redundant status filters', async () => {
  const ids = Array.from({ length: 500 }, (_, index) => String(index));
  transport.request
    .mockResolvedValueOnce(page(501, ...ids))
    .mockResolvedValueOnce(page(501, 'last'));
  const data = await store.dispatch(query.initiate({ ...args, statuses: [1, 0, 2] })).unwrap();
  expect(data.items).toHaveLength(501);
  expect(data.items[500]).toEqual(event('last'));
  expect(transport.request).toHaveBeenCalledTimes(2);
  transport.request.mock.calls.forEach(([request], index) => {
    expect(request.url).toBe('/calendar/view');
    expect(request.expectedSessionOwner).toBe(args.owner);
    expect(Object.fromEntries(request.params)).toEqual({
      academicYearId: 'year',
      skipCount: String(index * 500),
      maxResultCount: '500',
    });
  });
});

it('keeps each visible range distinct from other weeks and the annual summary', async () => {
  const week = {
    ...args,
    visibleStart: '2026-03-08T00:00:00-05:00',
    visibleEnd: '2026-03-15T00:00:00-04:00',
  };
  const next = { ...args, visibleStart: week.visibleEnd, visibleEnd: '2026-03-22T00:00:00-04:00' };
  transport.request.mockResolvedValue(page(0));
  await store.dispatch(query.initiate(week)).unwrap();
  await store.dispatch(query.initiate(next)).unwrap();
  await store.dispatch(query.initiate(args)).unwrap();
  await store.dispatch(query.initiate(week)).unwrap();
  expect(transport.request).toHaveBeenCalledTimes(3);
  const ranges = transport.request.mock.calls.map(([{ params }]) => [
    params.get('visibleStart'),
    params.get('visibleEnd'),
  ]);
  expect(ranges).toEqual([
    [week.visibleStart, week.visibleEnd],
    [next.visibleStart, next.visibleEnd],
    [null, null],
  ]);
});

it('preserves school dates for holidays and separately timed meetings while retaining instants', async () => {
  const dates = { startDate: '2026-12-23T00:00:00+00:00', endDate: '2026-12-24T00:00:00+00:00' };
  const expected = { startDate: '2026-12-23', endDate: '2026-12-24' };
  const items = [
    { id: 'break', calendarItemType: 1, ...dates },
    { id: 'festival', calendarItemType: 'Holiday', ...dates },
    { ...event('staff'), ...dates, startTime: '09:00:00', endTime: '10:00:00' },
    { ...event('instant'), ...dates },
  ];
  transport.request.mockResolvedValueOnce({ data: { totalCount: items.length, items } });
  const data = await store.dispatch(query.initiate(args)).unwrap();
  expect(data.items).toMatchObject([expected, expected, expected, dates]);
});

it('keeps each dated meeting across pages with one stable series id for details', async () => {
  const occurrence = (day: string) => ({
    ...event('series'),
    isMeeting: true,
    isRecurring: true,
    startDate: `${day}T00:00:00Z`,
    endDate: `${day}T00:00:00Z`,
    startTime: '09:00',
    endTime: '10:00',
  });
  transport.request
    .mockResolvedValueOnce({ data: { totalCount: 2, items: [occurrence('2027-01-06')] } })
    .mockResolvedValueOnce({ data: { totalCount: 2, items: [occurrence('2027-01-13')] } });
  const data = await store
    .dispatch(
      query.initiate({
        ...args,
        visibleStart: '2027-01-01T00:00:00+05:30',
        visibleEnd: '2027-02-01T00:00:00+05:30',
      })
    )
    .unwrap();
  expect(data.items.map(calendarRowId)).toEqual(['0:series:2027-01-06', '0:series:2027-01-13']);
  expect(data.items.map((item) => item.id)).toEqual(['series', 'series']);
});

it('keeps ordinary date-time ranges crossing UTC midnight separate from clock-only schedules', async () => {
  const startDate = dayjs('2026-12-23T00:30');
  const endDate = dayjs('2026-12-23T23:45');
  const dates = { startDate: startDate.toISOString(), endDate: endDate.toISOString() };
  const clocks = { startTime: '09:00', endTime: '10:00' };
  const items = [
    { ...event('range'), ...dates, ...clocks, isMeeting: false },
    {
      ...event('meeting'),
      ...clocks,
      isMeeting: true,
      startDate: '2026-12-23T21:30:00Z',
      endDate: '2026-12-23T21:30:00Z',
    },
    {
      ...event('legacy'),
      ...clocks,
      isMeeting: false,
      startDate: '2026-12-23T00:00:00+00:00',
      endDate: '2026-12-24T00:00:00+00:00',
    },
  ];
  transport.request.mockResolvedValueOnce({ data: { totalCount: items.length, items } });
  const data = await store.dispatch(query.initiate(args)).unwrap();
  expect(data.items).toMatchObject([
    { startDate: '2026-12-23', endDate: '2026-12-23', startTime: '00:30', endTime: '23:45' },
    { startDate: '2026-12-23', endDate: '2026-12-23', ...clocks },
    { startDate: '2026-12-23', endDate: '2026-12-24', ...clocks },
  ]);
});

it('keeps repeated filters and advances by actual rows returned when the server caps pages', async () => {
  transport.request.mockResolvedValueOnce(page(2, 'a')).mockResolvedValueOnce(page(2, 'b'));
  const data = await store
    .dispatch(
      query.initiate({
        ...args,
        eventTypeIds: ['first', 'second'],
        holidayTypeIds: ['holiday'],
        statuses: [0, 2],
      })
    )
    .unwrap();
  expect(data.items).toEqual([event('a'), event('b')]);
  const { params } = transport.request.mock.calls[1][0];
  expect(params.get('skipCount')).toBe('1');
  expect(params.getAll('eventTypeIds')).toEqual(['first', 'second']);
  expect(params.getAll('holidayTypeIds')).toEqual(['holiday']);
  expect(params.getAll('statuses')).toEqual(['0', '2']);
});

it('keeps a single zero status and isolates owners sharing the same academic year', async () => {
  transport.request.mockResolvedValueOnce(page(1, 'a')).mockResolvedValueOnce(page(0));
  await store.dispatch(query.initiate({ ...args, status: 0 })).unwrap();
  transport.owner = 'school:other';
  const other = await store
    .dispatch(query.initiate({ ...args, owner: 'school:other', status: 0 }))
    .unwrap();
  expect(other.items).toEqual([]);
  expect(transport.request.mock.calls[1][0].params.get('status')).toBe('0');
});

it('distinguishes a holiday and an event with the same id', async () => {
  transport.request.mockResolvedValueOnce({
    data: { totalCount: 2, items: [event('same'), { id: 'same', calendarItemType: 1 }] },
  });
  const { items } = await store.dispatch(query.initiate(args)).unwrap();
  expect(items.map(calendarRowId)).toEqual(['0:same', '1:same']);
});

it.each([
  page(2),
  page(2, 'a'),
  page(3, 'b'),
  page(2, 'b', 'c'),
  { data: { items: [] } },
  { error: { status: 403 } },
])('rejects partial or inconsistent results and retries from the start', async (failed) => {
  transport.request.mockResolvedValueOnce(page(2, 'a')).mockResolvedValueOnce(failed);
  const result = await store.dispatch(query.initiate(args));
  expect(result.isError).toBe(true);
  expect(result.data).toBeUndefined();
  transport.request.mockResolvedValueOnce(page(1, 'retry'));
  expect((await store.dispatch(query.initiate(args)).unwrap()).items).toEqual([event('retry')]);
  expect(transport.request.mock.calls[2][0].params.get('skipCount')).toBe('0');
});

it.each(['revision', 'owner'])('stops collecting rows on a session %s change', async (change) => {
  transport.request.mockImplementationOnce(async () => {
    if (change === 'revision') transport.revision += 1;
    else transport.owner = 'school:other';
    return page(2, 'private');
  });
  const result = await store.dispatch(query.initiate(args));
  expect(result.isError).toBe(true);
  expect(result.data).toBeUndefined();
  expect(transport.request).toHaveBeenCalledTimes(1);
});
