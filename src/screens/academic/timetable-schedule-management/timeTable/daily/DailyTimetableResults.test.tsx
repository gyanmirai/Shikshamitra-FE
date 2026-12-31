import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, describe } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import { DailyTimetableResults } from './DailyTimetableResults';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const scope = { date: '2026-12-11', academicYearId: 'year', academicMediumId: 'medium' };
const division = {
  standardId: 'class',
  standardName: 'Class 8',
  divisionId: 'division-a',
  divisionName: 'A',
  timetableId: 'timetable',
};
const period = {
  slotId: 'slot',
  slotSubjectId: 'slot-subject',
  periodNumber: 1,
  start: '2026-12-11T08:30:00+05:30',
  end: '2026-12-11T09:15:00+05:30',
  kind: 'period',
  subjectName: 'Mathematics',
  originalTeacherId: 'original',
  originalTeacherName: 'Anita Rao',
  effectiveTeacherId: 'substitute',
  effectiveTeacherName: 'Dev Shah',
  coverageStatus: 'substituted',
  substitutionId: 'duty',
  cover: [],
};

function renderSchedule() {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const theme = createTheme(defaultSettings);
  const content = (view: 'class' | 'teacher') => (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <DailyTimetableResults scope={scope} view={view} />
      </ThemeProvider>
    </Provider>
  );
  const { rerender } = render(content('class'));
  return () => rerender(content('teacher'));
}

describe('daily timetable results', () => {
  it('shows a closure in both views without a teaching period', async () => {
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academics/timetable/management/daily-grid', ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('date')).toBe(scope.date);
        expect(params.get('academicYearId')).toBe(scope.academicYearId);
        expect(params.get('academicMediumId')).toBe(scope.academicMediumId);
        return HttpResponse.json({
          totalCount: 1,
          items: [{ ...division, dayType: 'holiday', dayTitle: 'Weather closure', periods: [] }],
        });
      })
    );
    const showTeachers = renderSchedule();
    expect(await screen.findByText(/Weather closure/)).toBeVisible();
    expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();

    showTeachers();
    expect(await screen.findByText(/Weather closure/)).toBeVisible();
    expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
  });

  it('asks for review when the confirmed substitute can no longer take the period', async () => {
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academics/timetable/management/daily-grid', () =>
        HttpResponse.json({
          totalCount: 1,
          items: [
            { ...division, dayType: 'workingDay', periods: [{ ...period, coverNeedsReview: true }] },
          ],
        })
      )
    );
    renderSchedule();
    expect(await screen.findByText('Cover needs review')).toBeVisible();
    expect(screen.queryByText('Confirmed substitute')).not.toBeInTheDocument();
    expect(screen.getByText('Dev Shah')).toBeVisible();
  });

  it('keeps only the shortened schedule and shows both sides of confirmed cover', async () => {
    let requests = 0;
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academics/timetable/management/daily-grid', () => {
        requests += 1;
        return HttpResponse.json({
          totalCount: 1,
          items: [
            { ...division, dayType: 'halfDay', dayTitle: 'Short school day', periods: [period] },
          ],
        });
      })
    );
    const showTeachers = renderSchedule();
    const classRow = await screen.findByRole('row', { name: /Class 8/ });
    expect(within(classRow).getByText(/Half-day/)).toBeVisible();
    expect(within(classRow).getByText('Dev Shah')).toBeVisible();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);

    showTeachers();
    expect(await screen.findByText(/Short school day/)).toBeVisible();
    const original = screen.getByRole('row', { name: /^Anita Rao/ });
    const substitute = screen.getByRole('row', { name: /^Dev Shah/ });
    expect(within(original).getByText('Covered by Dev Shah')).toBeVisible();
    expect(within(substitute).getByText('Covering for Anita Rao')).toBeVisible();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(requests).toBe(1);
  });

  it('combines the same teacher across additional division pages', async () => {
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academics/timetable/management/daily-grid', ({ request }) => {
        const next = new URL(request.url).searchParams.get('skipCount') === '1';
        return HttpResponse.json({
          totalCount: 2,
          items: [
            {
              ...division,
              ...(next ? { divisionId: 'division-b', divisionName: 'B' } : {}),
              dayType: 'workingDay',
              periods: [{ ...period, subjectName: next ? 'Science' : 'Mathematics' }],
            },
          ],
        });
      })
    );
    const showTeachers = renderSchedule();
    await screen.findByText('Mathematics');
    showTeachers();
    fireEvent.click(screen.getByRole('button', { name: 'Load more divisions' }));
    await screen.findAllByText('Science');
    const substitute = screen.getByRole('row', { name: /^Dev Shah/ });
    expect(within(substitute).getByText('Mathematics')).toBeVisible();
    expect(within(substitute).getByText('Science')).toBeVisible();
  });

  it('keeps unpublished divisions out of both schedules and makes their names available on demand', async () => {
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/academics/timetable/management/daily-grid', () => HttpResponse.json({
        totalCount: 3,
        items: [
          { ...division, divisionId: 'division-b', divisionName: 'B', dayType: 'noPublishedTimetable', periods: [] },
          { ...division, divisionId: 'division-c', divisionName: 'C', dayType: 'noPublishedTimetable', periods: [] },
          { ...division, dayType: 'workingDay', periods: [period] },
        ],
      }))
    );

    const showTeachers = renderSchedule();
    const classGrid = await screen.findByRole('table', { name: 'Daily timetable by class' });
    expect(within(classGrid).getAllByRole('rowheader')).toHaveLength(1);
    expect(screen.queryByText('Class 8 · B')).not.toBeInTheDocument();

    showTeachers();
    const teacherGrid = screen.getByRole('table', { name: 'Daily timetable by teacher' });
    expect(within(teacherGrid).getAllByRole('rowheader')).toHaveLength(2);
    const disclosure = screen.getByRole('button', { name: 'Unpublished timetables (2)' });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(disclosure);
    const details = await screen.findByRole('dialog', { name: 'Unpublished timetables' });
    expect(within(details).getByText('Class 8 · B')).toBeVisible();
    expect(within(details).getByText('Class 8 · C')).toBeVisible();
  });
});
