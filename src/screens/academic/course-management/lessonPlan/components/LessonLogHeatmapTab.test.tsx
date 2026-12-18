import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import globalStateReducer from 'src/redux/globalState/globalSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { LessonLogHeatmapTab } from './LessonLogHeatmapTab';
import { canShowLessonPlanTab, canViewLessonLogHeatmap } from './LessonPlanNavigationTabs';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });

const date = '2026-09-30';
const scope = { academicYearId: 'year-one', academicMediumId: 'medium-one' };
const endpoint = '*/api/academic/curriculum/lesson-logs/heatmap';

const period = {
  key: { date, timetableId: 'timetable-one', slotId: 'slot-one', subjectId: 'math', scheduledTeacherId: 'teacher-one' },
  standardName: 'Class 10',
  divisionName: 'A',
  subjectName: 'Mathematics',
  periodNumber: 1,
  start: `${date}T08:30:00+05:30`,
  end: `${date}T09:15:00+05:30`,
  status: 'logged',
  excuseReason: null,
  isSubstitution: false,
};

function renderHeatmap(canView = true, classScope?: { standardId: string; divisionId?: string }) {
  const store = configureStore({
    reducer: {
      globalState: globalStateReducer,
      confirmPopup: confirmPopupReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const content = (academicMediumId: string) => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <LessonLogHeatmapTab {...scope} academicMediumId={academicMediumId} {...classScope} canView={canView} selectedDate={dayjs(date)} onDateChange={() => {}} />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  const { rerender } = render(content(scope.academicMediumId));
  return (academicMediumId: string) => rerender(content(academicMediumId));
}

describe('lesson log heatmap', () => {
  beforeEach(() => mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null))));

  it('requests only the linked class and division for the selected school date', async () => {
    const classScope = { standardId: 'class-ten', divisionId: 'division-a' };
    const requests: string[][] = [];
    mswServer.use(http.get(endpoint, ({ request }) => {
      requests.push([...new URL(request.url).searchParams.keys()]);
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ date, ...scope, ...classScope });
      return HttpResponse.json({ date, rows: [{ teacherId: 'teacher-one', teacherName: 'Meera Shah', approvedHalfDayLeave: false, periods: [{ ...period, status: 'missing' }] }] });
    }));
    renderHeatmap(true, classScope);
    expect(await screen.findByText('Class 10 · School time')).toBeVisible();
    const summary = screen.getByRole('group', { name: 'Period status totals' });
    expect(summary).toHaveTextContent('Logged 0');
    expect(summary).toHaveTextContent('Missing 1');
    expect(requests).toHaveLength(1);
  });

  it('uses the newly selected medium and removes teacher rows from the previous medium', async () => {
    mswServer.use(http.get(endpoint, ({ request }) => {
      const medium = new URL(request.url).searchParams.get('academicMediumId');
      const teacherName = medium === 'medium-two' ? 'Anita Rao' : 'Meera Shah';
      return HttpResponse.json({ date, rows: [{ teacherId: medium, teacherName, periods: [period] }] });
    }));

    const selectMedium = renderHeatmap();
    expect(await screen.findByRole('rowheader', { name: 'Meera Shah' })).toBeVisible();
    selectMedium('medium-two');
    expect(screen.queryByRole('rowheader', { name: 'Meera Shah' })).not.toBeInTheDocument();
    expect(await screen.findByRole('rowheader', { name: 'Anita Rao' })).toBeVisible();
  });

  it('combines partial teacher-name search and status without fetching the day again', async () => {
    let reads = 0;
    mswServer.use(http.get(endpoint, () => {
      reads += 1;
      return HttpResponse.json({
        date,
        rows: [
          { teacherId: 'teacher-one', teacherName: 'Meera Shah', periods: [period] },
          { teacherId: 'teacher-two', teacherName: 'Anita Shah', periods: [
            { ...period, key: { ...period.key, slotId: 'slot-two' }, status: 'missing', periodNumber: 2 },
          ] },
          { teacherId: 'teacher-three', teacherName: 'Dev Rao', periods: [
            { ...period, key: { ...period.key, slotId: 'slot-three' }, periodNumber: 3 },
          ] },
        ],
      });
    }));
    renderHeatmap();
    const search = await screen.findByRole('searchbox', { name: 'Search teacher' });
    const table = screen.getByRole('table', { name: 'Lesson log heatmap' });
    const summary = screen.getByLabelText('Period status totals');
    expect(summary).toHaveTextContent('Logged 2');
    expect(summary).toHaveTextContent('Missing 1');
    fireEvent.change(search, { target: { value: ' SHAH ' } });
    expect(within(table).getByRole('rowheader', { name: 'Meera Shah' })).toBeVisible();
    expect(within(table).getByRole('rowheader', { name: 'Anita Shah' })).toBeVisible();
    expect(within(table).queryByRole('rowheader', { name: 'Dev Rao' })).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Status' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Missing' }));
    expect(within(table).getByRole('rowheader', { name: 'Anita Shah' })).toBeVisible();
    expect(within(table).queryByRole('rowheader', { name: 'Meera Shah' })).not.toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Period 3' })).toBeVisible();
    expect(summary).toHaveTextContent('Logged 2');
    fireEvent.change(search, { target: { value: 'Nobody' } });
    expect(screen.getByText('No teachers match your search.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Clear teacher search' }));
    expect(search).toHaveValue('');
    expect(within(screen.getByRole('table')).getByRole('rowheader', { name: 'Anita Shah' })).toBeVisible();
    expect(reads).toBe(1);
  });

  it('opens details for each assignment and preserves the row-level half-day warning', async () => {
    const queries: Record<string, string>[] = [];
    mswServer.use(http.get(endpoint, ({ request }) => {
      queries.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({
        date,
        rows: [
          {
            teacherId: 'teacher-one',
            teacherName: 'Meera Shah',
            approvedHalfDayLeave: true,
            periods: [
              period,
              { ...period, key: { ...period.key, slotId: 'slot-two' }, start: `${date}T08:45:00+05:30`, end: `${date}T09:30:00+05:30`, subjectName: 'English', status: 'missing' },
              { ...period, key: { ...period.key, slotId: 'slot-three' }, periodNumber: 2, status: 'excused', excuseReason: 'approvedLeave' },
              { ...period, key: { ...period.key, slotId: 'slot-four' }, periodNumber: 3, status: 'excused', excuseReason: 'confirmedSubstitution' },
              { ...period, key: { ...period.key, slotId: 'slot-six' }, periodNumber: 4, status: 'unavailable' },
            ],
          },
          {
            teacherId: 'teacher-two',
            teacherName: null,
            approvedHalfDayLeave: false,
            periods: [{ ...period, key: { ...period.key, slotId: 'slot-five' }, periodNumber: null, status: 'upcoming', isSubstitution: true }],
          },
        ],
      });
    }));

    renderHeatmap();
    const table = await screen.findByRole('table', { name: 'Lesson log heatmap' });
    const teacherRow = within(table).getByRole('row', { name: /Meera Shah/ });
    const [firstPeriod] = within(teacherRow).getAllByRole('cell');
    expect(queries).toEqual([{ date, ...scope }]);
    expect(within(teacherRow).getByRole('rowheader')).toHaveTextContent('Approved half-day leave');
    expect(screen.getByRole('alert')).toHaveTextContent('Confirm which periods');
    expect(within(firstPeriod).getByText('Logged')).toBeVisible();
    expect(within(firstPeriod).getByText('Missing')).toBeVisible();
    expect(within(firstPeriod).getByText('English')).toBeVisible();
    const details = screen.getByRole('region', { name: 'Selected period details' });
    fireEvent.click(within(firstPeriod).getByRole('button', { name: /Mathematics, Logged/ }));
    expect(details).toHaveTextContent('8:30 AM – 9:15 AM');
    fireEvent.click(within(firstPeriod).getByRole('button', { name: /English, Missing/ }));
    expect(details).toHaveTextContent('8:45 AM – 9:30 AM');
    expect(within(teacherRow).getAllByText('Excused')).toHaveLength(2);
    fireEvent.click(within(teacherRow).getByRole('button', { name: /Period 2, Mathematics, Excused/ }));
    expect(details).toHaveTextContent('Approved leave');
    fireEvent.click(within(teacherRow).getByRole('button', { name: /Period 3, Mathematics, Excused/ }));
    expect(details).toHaveTextContent('Confirmed substitution');
    expect(within(teacherRow).getByRole('button', { name: /Coverage unresolved/ })).toBeVisible();
    expect(within(table).getByRole('columnheader', { name: 'Unnumbered periods' })).toBeVisible();
    expect(within(teacherRow).getByRole('cell', { name: 'No assigned period' })).toBeVisible();
    expect(within(table).getByRole('rowheader', { name: 'Teacher name unavailable' })).toBeVisible();
    fireEvent.click(within(table).getByRole('button', { name: /Upcoming/ }));
    expect(details).toHaveTextContent('Substitution');
  });

  it.each([
    ['approvedMorningLeave', 'Approved morning leave', 0],
    ['approvedAfternoonLeave', 'Approved afternoon leave', 1],
  ])('shows %s only on the affected period without a manual-review warning', async (excuseReason, label, excusedIndex) => {
    const periods = [period, {
      ...period,
      key: { ...period.key, slotId: 'afternoon-slot' },
      periodNumber: 2,
      start: `${date}T13:00:00+05:30`,
      end: `${date}T13:45:00+05:30`,
    }].map((assignment, index) => ({
      ...assignment,
      status: index === excusedIndex ? 'excused' : 'missing',
      excuseReason: index === excusedIndex ? excuseReason : null,
    }));
    mswServer.use(http.get(endpoint, () => HttpResponse.json({
      date,
      rows: [{
        teacherId: 'teacher-one',
        teacherName: 'Meera Shah',
        approvedHalfDayLeave: true,
        hasUnspecifiedHalfDayLeave: false,
        periods,
      }],
    })));

    renderHeatmap();
    const row = await screen.findByRole('row', { name: /Meera Shah/ });
    const cells = within(row).getAllByRole('cell');
    fireEvent.click(within(cells[excusedIndex]).getByRole('button', { name: /Excused/ }));
    expect(screen.getByRole('region', { name: 'Selected period details' })).toHaveTextContent(label);
    expect(within(cells[1 - excusedIndex]).getByText('Missing')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(within(row).getByRole('rowheader')).not.toHaveTextContent('Approved half-day leave');
  });

  it('shows the tab to admins and reporting managers with Lesson Plan View', () => {
    let reads = 0;
    mswServer.use(http.get(endpoint, () => {
      reads += 1;
      return HttpResponse.json({ date, rows: [] });
    }));
    expect(canShowLessonPlanTab('lessonLogHeatmap', true, true, false)).toBe(false);
    expect(canShowLessonPlanTab('lessonLogHeatmap', false, true, true)).toBe(false);
    expect(canShowLessonPlanTab('lessonLogHeatmap', true, false, true)).toBe(true);
    const view = { name: 'Academics.CurriculumManagement.LessonPlan.View', isGranted: true };
    expect(canViewLessonLogHeatmap([view], true)).toBe(true);
    expect(canViewLessonLogHeatmap([view], false)).toBe(false);
    expect(canViewLessonLogHeatmap([{ ...view, grantedByBuiltInAdmin: true }], false)).toBe(true);
    expect(canViewLessonLogHeatmap([], true)).toBe(false);
    renderHeatmap(false);
    expect(screen.getByRole('alert')).toHaveTextContent('school administrators and reporting managers');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(reads).toBe(0);
  });

  it('removes teacher rows and totals when a refresh denies access', async () => {
    let allowed = true;
    mswServer.use(http.get(endpoint, () => allowed
      ? HttpResponse.json({ date, rows: [{ teacherId: 'teacher-one', teacherName: 'Meera Shah', periods: [period] }] })
      : HttpResponse.json({ error: { message: 'Access denied' } }, { status: 403 })));
    renderHeatmap();
    expect(await screen.findByRole('rowheader', { name: 'Meera Shah' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Period status totals' })).toBeVisible();

    allowed = false;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('school administrators and reporting managers');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Period status totals' })).not.toBeInTheDocument();
  });

  it('distinguishes a failed request from an empty heatmap and offers retry', async () => {
    let fail = true;
    mswServer.use(http.get(endpoint, () => fail
      ? HttpResponse.json({ error: { message: 'Internal payload' } }, { status: 500 })
      : HttpResponse.json({ date, rows: [] })));
    renderHeatmap();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the lesson log heatmap.');
    expect(screen.queryByText('Internal payload')).not.toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No teaching periods')).toBeVisible();
  });
});
