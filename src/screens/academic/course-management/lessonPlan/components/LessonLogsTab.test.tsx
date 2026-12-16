import dayjs from 'dayjs';
import { useState } from 'react';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import globalStateReducer from 'src/redux/globalState/globalSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { LessonLogsTab } from './LessonLogsTab';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });

const endpoint = '*/api/academic/curriculum/lesson-logs';
const date = '2026-09-30';
const scope = { academicYearId: 'year-one', academicMediumId: 'medium-one' };
const period = {
  key: { date, timetableId: 'timetable-one', slotId: 'slot-one', subjectId: 'math', scheduledTeacherId: null },
  standardId: 'class-ten',
  standardName: 'Class 10',
  divisionId: 'division-a',
  divisionName: 'A',
  subjectName: 'Mathematics',
  periodNumber: 1,
  start: `${date}T08:30:00+05:30`,
  end: `${date}T09:15:00+05:30`,
  isSubstitution: true,
};

function DateFixture({ canAdd }: { canAdd: boolean }) {
  const [selectedDate, setDate] = useState(dayjs(date));
  return <LessonLogsTab {...scope} selectedDate={selectedDate} onDateChange={setDate} canAdd={canAdd} />;
}

function renderLogs(canAdd = true) {
  const store = configureStore({
    reducer: {
      globalState: globalStateReducer,
      confirmPopup: confirmPopupReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <DateFixture canAdd={canAdd} />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
}

async function openLog() {
  fireEvent.click(await screen.findByRole('button', { name: /Log period 1/ }));
  return within(screen.getByRole('dialog', { name: 'Log Lesson' }));
}

describe('period lesson logging', () => {
  beforeEach(() => mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null))));

  it.each([
    { classConducted: true, field: 'Topic covered', content: 'Quadratic equations' },
    { classConducted: false, field: 'Reason class was missed', content: 'School assembly' },
  ])('validates and saves a period where classConducted is $classConducted', async ({ classConducted, field, content }) => {
    const readParams: Record<string, string>[] = [];
    const saves: unknown[] = [];
    mswServer.use(
      http.get(`${endpoint}/my-periods`, ({ request }) => {
        readParams.push(Object.fromEntries(new URL(request.url).searchParams));
        const logged = saves.length > 0;
        return HttpResponse.json({ date, periods: [{ ...period, isLogged: logged, canLog: !logged }] });
      }),
      http.post(endpoint, async ({ request }) => {
        const payload = await request.json();
        if (!payload || typeof payload !== 'object') return HttpResponse.json(null, { status: 400 });
        saves.push(payload);
        return HttpResponse.json({ ...payload, id: 'log-one', savedAt: `${date}T10:00:00+05:30` }, { status: 201 });
      })
    );

    renderLogs();
    const dialog = await openLog();
    if (!classConducted) fireEvent.click(dialog.getByRole('radio', { name: 'No' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    expect(await dialog.findByText(classConducted ? 'Enter the topic covered.' : 'Enter the reason the class was missed.')).toBeVisible();
    expect(saves).toHaveLength(0);

    fireEvent.change(dialog.getByRole('textbox', { name: field }), { target: { value: ` ${content} ` } });
    fireEvent.change(dialog.getByRole('textbox', { name: 'Notes' }), { target: { value: ' Optional note ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Logged')).toBeVisible();
    await waitFor(() => expect(readParams).toEqual([{ ...scope, date }, { ...scope, date }]));
    expect(saves).toEqual([{
      ...scope,
      periodKey: period.key,
      classConducted,
      topicCovered: classConducted ? content : null,
      missedReason: classConducted ? null : content,
      notes: 'Optional note',
    }]);
  });

  it('refreshes the existing period after a duplicate conflict without posting again', async () => {
    let reads = 0;
    let attempts = 0;
    mswServer.use(
      http.get(`${endpoint}/my-periods`, () => {
        reads += 1;
        return HttpResponse.json({ date, periods: [{ ...period, isLogged: reads > 1, canLog: reads === 1 }] });
      }),
      http.post(endpoint, () => {
        attempts += 1;
        return HttpResponse.json({ error: { code: 'Academic:LessonLog:AlreadySaved', message: 'Internal ABP message' } }, { status: 409 });
      })
    );

    renderLogs();
    const dialog = await openLog();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Topic covered' }), { target: { value: 'Quadratic equations' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('A lesson log already exists for this period.')).toBeVisible();
    expect(await screen.findByText('Logged')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Log period 1/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Internal ABP message')).not.toBeInTheDocument();
    expect(reads).toBe(2);
    expect(attempts).toBe(1);
  });

  it.each([true, false])('honors period eligibility with Add grant %s', async (canAdd) => {
    mswServer.use(http.get(`${endpoint}/my-periods`, () => HttpResponse.json({
      date,
      periods: [
        { ...period, isLogged: false, canLog: true },
        { ...period, key: { ...period.key, slotId: 'slot-two' }, periodNumber: 2, isLogged: false, canLog: false },
      ],
    })));
    renderLogs(canAdd);
    expect(await screen.findByText('Available after the period ends')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Log period 2/ })).not.toBeInTheDocument();
    if (canAdd) expect(screen.getByRole('button', { name: /Log period 1/ })).toBeEnabled();
    else {
      expect(screen.getByText('Ready to log')).toBeVisible();
      expect(screen.queryByRole('button', { name: /Log period 1/ })).not.toBeInTheDocument();
    }
  });

  it('shows actionable guidance when the teacher cannot read periods', async () => {
    mswServer.use(http.get(`${endpoint}/my-periods`, () =>
      HttpResponse.json({ error: { message: 'Internal employee identity' } }, { status: 403 })
    ));
    renderLogs();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ask your school administrator to check your Lesson Plan access and active staff profile.'
    );
    expect(screen.queryByText('Internal employee identity')).not.toBeInTheDocument();
    expect(screen.queryByText('No teaching periods')).not.toBeInTheDocument();
  });

  it.each([
    { status: 409, code: 'PeriodChanged', message: /The timetable changed/ },
    { status: 400, code: 'PeriodNotEnded', message: /This period has yet to end/ },
  ])('re-reads period eligibility after $code', async ({ status, code, message }) => {
    let reads = 0;
    mswServer.use(
      http.get(`${endpoint}/my-periods`, () => {
        reads += 1;
        return HttpResponse.json({ date, periods: [{ ...period, isLogged: false, canLog: reads === 1 }] });
      }),
      http.post(endpoint, () => HttpResponse.json({
        error: { code: `Academic:LessonLog:${code}` },
      }, { status }))
    );

    renderLogs();
    const dialog = await openLog();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Topic covered' }), { target: { value: 'Quadratic equations' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText(message)).toBeVisible();
    expect(await screen.findByText('Available after the period ends')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Log period 1/ })).not.toBeInTheDocument();
    expect(reads).toBe(2);
  });

  it('clears the previous day’s log actions while the next day is loading', async () => {
    let releaseNextDay = () => {};
    const nextDayReady = new Promise<void>((resolve) => { releaseNextDay = resolve; });
    mswServer.use(http.get(`${endpoint}/my-periods`, async ({ request }) => {
      const requestedDate = new URL(request.url).searchParams.get('date');
      if (requestedDate === date) return HttpResponse.json({ date, periods: [{ ...period, isLogged: false, canLog: true }] });
      await nextDayReady;
      return HttpResponse.json({ date: requestedDate, periods: [] });
    }));

    renderLogs();
    expect(await screen.findByRole('button', { name: /Log period 1/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
    expect(screen.queryByRole('button', { name: /Log period 1/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading teaching periods' })).toBeVisible();
    releaseNextDay();
    expect(await screen.findByText('No teaching periods')).toBeVisible();
  });
});
