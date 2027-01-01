import type { PropsWithChildren } from 'react';

import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe } from 'vitest';
import globalState from 'src/redux/globalState/globalSlice';
import { act, waitFor, renderHook } from '@testing-library/react';
import { DayType, CalendarDayStatus } from 'src/enums/academic-calendar';
import { academicCalendarApi } from 'src/redux/academicAPI/AcademicCalendarApi/academic-calendar-api';

import { useAcademicDatePickerRules } from './useAcademicDatePickerRules';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

describe('academic picker holiday synchronization', () => {
  it('requests resolved markers directly for the selected school date', async () => {
    const requested: string[] = [];
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academic/calendars/resolved-days', ({ request }) => {
        const params = new URL(request.url).searchParams;
        requested.push(`${params.get('academicMediumId')}:${params.get('date')}`);
        return HttpResponse.json([]);
      })
    );
    const store = configureStore({
      reducer: { globalState, [api.reducerPath]: api.reducer },
      middleware: (defaults) => defaults().concat(api.middleware),
    });
    const wrapper = ({ children }: PropsWithChildren) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useAcademicDatePickerRules({
      academicMediumId: 'english', anchorDate: dayjs('2026-10-29'),
    }), { wrapper });
    await waitFor(() => expect(requested.length).toBeGreaterThan(0));
    expect(requested).toEqual(['english:2026-10-29']);
    await act(async () => { result.current.setVisibleMonth(dayjs('2026-11-01')); });
    await waitFor(() => expect(result.current.visibleMonth.format('YYYY-MM')).toBe('2026-11'));
    await waitFor(() => expect(requested).toEqual(['english:2026-10-29', 'english:2026-11-01']));
  });

  it('does not send an invalid initial anchor to the calendar API', async () => {
    const dates: (string | null)[] = [];
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academic/calendars/resolved-days', ({ request }) => {
        dates.push(new URL(request.url).searchParams.get('date'));
        return HttpResponse.json([]);
      })
    );
    const store = configureStore({
      reducer: { globalState, [api.reducerPath]: api.reducer },
      middleware: (defaults) => defaults().concat(api.middleware),
    });
    const wrapper = ({ children }: PropsWithChildren) => <Provider store={store}>{children}</Provider>;
    const { result } = renderHook(() => useAcademicDatePickerRules({
      academicMediumId: 'english', anchorDate: dayjs(''),
    }), { wrapper });
    await waitFor(() => expect(dates).toHaveLength(1));
    expect(result.current.visibleMonth.isValid()).toBe(true);
    expect(dates).toEqual([result.current.visibleMonth.format('YYYY-MM-DD')]);
  });

  it('uses the school date, ignores cancelled holidays and unblocks after deletion', async () => {
    const timestamp = '2026-09-14T00:00:00Z';
    const calendarDate = dayjs('2026-09-14');
    const earlierDate = calendarDate.subtract(1, 'day');
    let deleted = false;
    let reads = 0;
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academic/calendars/calendar-one/days', () => {
        reads += 1;
        return HttpResponse.json([
          ...(!deleted
            ? [
                {
                  id: 'holiday-one',
                  date: timestamp,
                  title: 'Ganesh Chaturthi',
                  dayType: DayType.Holiday,
                  status: CalendarDayStatus.Active,
                  appliesToAll: true,
                },
              ]
            : []),
          {
            id: 'cancelled-holiday',
            date: earlierDate.format('YYYY-MM-DD'),
            title: 'Cancelled holiday',
            dayType: DayType.Holiday,
            status: CalendarDayStatus.Cancelled,
            appliesToAll: true,
          },
        ]);
      }),
      http.delete('*/api/academic/calendar-days/holiday-one', () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      })
    );
    const store = configureStore({
      reducer: { globalState, [api.reducerPath]: api.reducer },
      middleware: (defaults) => defaults().concat(api.middleware),
    });
    const wrapper = ({ children }: PropsWithChildren) => (
      <Provider store={store}>{children}</Provider>
    );
    const { result } = renderHook(
      () =>
        useAcademicDatePickerRules({
          calendarId: 'calendar-one',
          anchorDate: calendarDate,
        }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    await waitFor(() => expect(reads).toBe(1));
    expect(result.current.getBlockingDay(calendarDate)?.id).toBe('holiday-one');
    expect(result.current.getBlockingDay(earlierDate)).toBeUndefined();
    await act(async () => {
      await store
        .dispatch(academicCalendarApi.endpoints.deleteCalendarDay.initiate('holiday-one'))
        .unwrap();
    });
    await waitFor(() => expect(reads).toBe(2));
    await waitFor(() => expect(result.current.getBlockingDay(calendarDate)).toBeUndefined());
  });
});
