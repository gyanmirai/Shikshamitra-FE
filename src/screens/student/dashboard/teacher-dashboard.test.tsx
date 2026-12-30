import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { mountAdmin, adminContext, adminPermissions } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const classes = [
  {
    boardId: 'board-1',
    mediumId: 'medium-1',
    standardId: 'class-5',
    divisionId: 'division-a',
    className: 'Class 5',
    divisionName: 'A',
  },
  {
    boardId: 'board-1',
    mediumId: 'medium-1',
    standardId: 'class-6',
    divisionId: 'division-b',
    className: 'Class 6',
    divisionName: 'B',
  },
];

const registerHref =
  '/student/attendance/take-attendance?year=year-1&board=board-1&medium=medium-1&class=class-5&division=division-a&date=2026-12-04';

function serveTeacher(reads: URLSearchParams[], canViewTrend = false) {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'teacher' })
    ),
    http.get('*/api/students/dashboard/teacher/follow-ups', ({ request }) => {
      const params = new URL(request.url).searchParams;
      return HttpResponse.json({
        schoolDate: params.get('schoolDate'),
        from: params.get('from') ?? '2026-11-05',
        to: params.get('schoolDate'),
        repeatedAbsenceDetailsVisible: true,
        repeatedAbsenceStudentCount: 0,
        repeatedAbsences: [],
        reportHref: '/student/attendance/reports?year=year-1&assignedOnly=1',
      });
    }),
    http.get('*/api/students/dashboard/teacher', ({ request }) => {
      const query = new URL(request.url).searchParams;
      reads.push(query);
      const division = query.get('divisionId');
      const date = query.get('date') ?? '2026-12-04';
      return HttpResponse.json({
        classes,
        availability: 'available',
        provisional: false,
        canViewBirthdays: false,
        canViewTrend,
        schoolToday: '2026-12-04',
        schoolDate: date,
        activeStudents: division ? 20 : 47,
        absentCount: 0,
        absences: [],
        registers: [
          {
            ...classes[0],
            status: 'draft',
            canMark: true,
            href: registerHref.replace('2026-12-04', date),
          },
          { ...classes[1], status: 'notScheduled', canMark: false },
        ].filter((register) => !division || register.divisionId === division),
      });
    })
  );
}

it('opens live attendance reports with the exact teacher and date scope from the trend', async () => {
  const reportsUrl =
    '/student/attendance/reports?year=year-1&assignedOnly=1&from=2026-11-28&to=2026-12-04&division=division-a';
  serveTeacher([], true);
  mswServer.use(
    http.get('*/api/students/dashboard/teacher/trend', () =>
      HttpResponse.json({
        from: '2026-11-28',
        to: '2026-12-04',
        points: [],
        threshold: 75,
        belowTargetCount: 2,
        reportHref: reportsUrl,
        belowTargetHref: `${reportsUrl}&belowTarget=1`,
      })
    )
  );

  mountAdmin(adminPermissions, 'year=year-1&tab=analytics');

  expect(await screen.findByRole('link', { name: 'View attendance report' })).toHaveAttribute(
    'href',
    `${reportsUrl}&view=picker&report=EligibleRegister`
  );
  expect(screen.queryByRole('link', { name: /2 students below/ })).not.toBeInTheDocument();
});

it('scopes Analytics and follow-up task counts to the selected assigned division and range', async () => {
  const trendReads: URLSearchParams[] = [];
  const followupReads: URLSearchParams[] = [];
  const reportHref =
    '/student/attendance/reports?year=year-1&assignedOnly=1&from=2026-11-28&to=2026-12-04';
  serveTeacher([], true);
  mswServer.use(
    http.get('*/api/students/dashboard/teacher/trend', ({ request }) => {
      const params = new URL(request.url).searchParams;
      trendReads.push(params);
      const selected = params.get('divisionId');
      const classRows = classes
        .filter((row) => !selected || row.divisionId === selected)
        .map((row) => ({
          ...row,
          activeStudents: 20,
          expectedRegisters: 5,
          submittedRegisters: 4,
          attendanceRate: null,
          reportHref: `${reportHref}&division=${row.divisionId}`,
        }));
      return HttpResponse.json({
        from: params.get('from'),
        to: params.get('to'),
        points: [{ date: '2026-12-04', percentage: null }],
        threshold: 75,
        expectedRegisters: classRows.length * 5,
        submittedRegisters: classRows.length * 4,
        present: 15,
        absent: 4,
        approvedLeave: 1,
        classes: classRows,
        belowTargetCount: 0,
        belowTargetDetailsVisible: true,
        belowTargetStudents: [],
        reportHref,
      });
    }),
    http.get('*/api/students/dashboard/teacher/follow-ups', ({ request }) => {
      const params = new URL(request.url).searchParams;
      followupReads.push(params);
      const rows =
        params.get('divisionId') === 'division-b'
          ? []
          : [
              {
                studentId: 'student-1',
                enrollmentId: 'enrollment-1',
                studentName: 'Aarav Example',
                className: 'Class 5',
                divisionName: 'A',
                standardId: 'class-5',
                divisionId: 'division-a',
                consecutiveDays: 3,
                from: '2026-12-02',
                to: '2026-12-04',
                href: `${reportHref}&division=division-a`,
              },
            ];
      return HttpResponse.json({
        schoolDate: params.get('schoolDate'),
        from: params.get('from'),
        to: params.get('schoolDate'),
        repeatedAbsenceDetailsVisible: true,
        repeatedAbsenceStudentCount: rows.length,
        repeatedAbsences: rows,
        reportHref,
      });
    })
  );
  mountAdmin(adminPermissions, 'year=year-1&tab=analytics');
  expect(
    await screen.findByRole('heading', { name: 'Attendance Trend' }, { timeout: 10000 })
  ).toBeVisible();
  expect(await screen.findByText('Aarav Example')).toBeVisible();
  expect(screen.getByText('8/10')).toBeVisible();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'My Classes' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Class 5 · A' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: '4/5' })).toBeVisible());
  expect(trendReads.at(-1)?.get('divisionId')).toBe('division-a');
  expect(followupReads.at(-1)?.get('divisionId')).toBe('division-a');
  fireEvent.click(screen.getByRole('button', { name: 'View repeated absences' }));
  expect(await screen.findByRole('tab', { name: 'Tasks' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(await screen.findByText('Aarav Example')).toBeVisible();
  expect(followupReads.at(-1)?.get('from')).toBe('2026-11-28');
  expect(followupReads.at(-1)?.get('schoolDate')).toBe('2026-12-04');
  expect(screen.getByRole('combobox', { name: 'My Classes' })).toHaveTextContent('Class 5 · A');
  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'My Classes' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Class 6 · B' }));
  await waitFor(() => expect(followupReads.at(-1)?.get('divisionId')).toBe('division-b'));
  expect(screen.queryByText('Aarav Example')).not.toBeInTheDocument();
}, 30000);

it('loads only assigned class options and opens the dated register with the server-supplied action', async () => {
  const reads: URLSearchParams[] = [];
  serveTeacher(reads);

  mountAdmin(adminPermissions, 'year=year-1');
  const picker = await screen.findByRole('combobox', { name: 'My Classes' });
  const attendance = within(await screen.findByRole('table', { name: /Attendance registers/i }));
  expect(
    attendance.getByRole('row', { name: /Class 6.*B.*No attendance scheduled/ })
  ).toBeVisible();
  expect(attendance.getByRole('link', { name: /Continue draft/ })).toHaveAttribute(
    'href',
    registerHref
  );
  expect(screen.queryByRole('combobox', { name: 'Dashboard view (test)' })).not.toBeInTheDocument();
  expect(
    screen.getByRole('progressbar', { name: 'Attendance register submission progress' })
  ).toHaveAttribute('aria-valuetext', '0 of 1 register submitted');
  fireEvent.click(screen.getByRole('button', { name: 'View registers to submit' }));
  expect(attendance.queryByRole('row', { name: /Class 6.*B/ })).not.toBeInTheDocument();
  expect(attendance.getAllByRole('row')).toHaveLength(2);
  expect(document.activeElement).toContainElement(
    screen.getByRole('table', { name: /Attendance registers/i })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show all registers' }));

  fireEvent.mouseDown(picker);
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'All assigned classes',
    'Class 5 · A',
    'Class 6 · B',
  ]);
  fireEvent.click(screen.getByRole('option', { name: 'Class 6 · B' }));

  await screen.findByRole('row', { name: /Class 6.*B.*No attendance scheduled/ });
  expect(screen.queryByRole('link', { name: /Continue draft/ })).not.toBeInTheDocument();
  expect(reads.at(-1)?.get('divisionId')).toBe('division-b');
  expect(reads.at(-1)?.get('academicYearId')).toBe('year-1');
  expect(reads.at(-1)?.has('preview')).toBe(false);
});

it('changes the register date only when a school date is chosen and returns to the server school day', async () => {
  const reads: URLSearchParams[] = [];
  serveTeacher(reads);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('pointer: fine') || query.includes('prefers-reduced-motion'),
    media: query,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  try {
    mountAdmin(adminPermissions, 'year=year-1');
    await screen.findByRole('link', { name: /Continue draft/ });
    expect(screen.getByRole('heading', { name: 'Today’s Attendance' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Choose date/ }));
    expect(await screen.findByRole('gridcell', { name: '5' })).toBeDisabled();
    expect(reads).toHaveLength(1);
    fireEvent.click(screen.getByRole('gridcell', { name: '3' }));
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Continue draft/ })).toHaveAttribute(
        'href',
        registerHref.replace('2026-12-04', '2026-12-03')
      )
    );
    expect(reads.at(-1)?.get('date')).toBe('2026-12-03');
    fireEvent.click(screen.getByRole('button', { name: /^Today$/ }));
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Continue draft/ })).toHaveAttribute(
        'href',
        registerHref
      )
    );
    expect(screen.getByRole('heading', { name: 'Today’s Attendance' })).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
  }
});
