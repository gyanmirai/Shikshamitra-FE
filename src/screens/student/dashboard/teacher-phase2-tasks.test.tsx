import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { mountAdmin, adminContext } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const reportHref =
  '/student/attendance/reports?year=year-1&assignedOnly=1&from=2026-11-28&to=2026-12-04';

const classes = [
  {
    boardId: 'board-1',
    mediumId: 'medium-1',
    boardName: 'CBSE',
    mediumName: 'English',
    standardId: 'class-5',
    divisionId: 'division-a',
    className: 'Class 5',
    divisionName: 'A',
    pendingLeaveHref:
      '/student/attendance/leave-absent?dashboard=pending&year=year-1&medium=medium-1&class=class-5&division=division-a',
  },
  {
    boardId: 'board-2',
    mediumId: 'medium-2',
    boardName: 'State',
    mediumName: 'English',
    standardId: 'class-6',
    divisionId: 'division-b',
    className: 'Class 6',
    divisionName: 'B',
    pendingLeaveHref:
      '/student/attendance/leave-absent?dashboard=pending&year=year-1&medium=medium-2&class=class-6&division=division-b',
  },
];

function serveTasks() {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'teacher' })
    ),
    http.get('*/api/students/dashboard/teacher', ({ request }) => {
      const division = new URL(request.url).searchParams.get('divisionId');
      const selected = classes.filter((item) => !division || item.divisionId === division);
      return HttpResponse.json({
        classes,
        schoolDate: '2026-12-04',
        schoolToday: '2026-12-04',
        availability: 'available',
        provisional: false,
        canViewBirthdays: false,
        canViewTrend: true,
        activeStudents: selected.length * 30,
        pendingLeaveCount: division === 'division-a' ? 1 : division === 'division-b' ? 2 : 3,
        registers: selected.map((item) => ({
          ...item,
          status: item.divisionId === 'division-a' ? 'draft' : 'submitted',
          canMark: item.divisionId === 'division-a',
          href: `/student/attendance/take-attendance?year=year-1&division=${item.divisionId}&date=2026-12-04`,
        })),
        absentCount: 0,
        absences: [],
      });
    }),
    http.get('*/api/students/dashboard/teacher/trend', ({ request }) => {
      const division = new URL(request.url).searchParams.get('divisionId');
      const rows = classes.filter((item) => !division || item.divisionId === division);
      return HttpResponse.json({
        from: '2026-11-28',
        to: '2026-12-04',
        points: [],
        threshold: 75,
        belowTargetCount: rows.length,
        belowTargetDetailsVisible: true,
        belowTargetReportHref: `${reportHref}&belowTarget=1${division ? `&division=${division}` : ''}`,
        belowTargetStudents: rows.map((row, index) => ({
          ...row,
          studentId: `student-${row.divisionId}`,
          enrollmentId: `enrollment-${row.divisionId}`,
          name: row.divisionId === 'division-a' ? 'Aarav Shah' : 'Meera Patel',
          percentage: 60 + index,
          recordedDays: 5,
          expectedDays: 5,
          href: `${reportHref}&division=${row.divisionId}&belowTarget=1`,
        })),
      });
    }),
    http.get('*/api/students/dashboard/teacher/follow-ups', ({ request }) => {
      const division = new URL(request.url).searchParams.get('divisionId');
      const rows = classes.filter((item) => !division || item.divisionId === division);
      return HttpResponse.json({
        schoolDate: '2026-12-04',
        from: '2026-11-28',
        to: '2026-12-04',
        repeatedAbsenceDetailsVisible: true,
        repeatedAbsenceStudentCount: rows.length,
        reportHref: `${reportHref}${division ? `&division=${division}` : ''}`,
        repeatedAbsences: rows.map((row) => ({
          ...row,
          studentId: `student-${row.divisionId}`,
          enrollmentId: `enrollment-${row.divisionId}`,
          studentName: row.divisionId === 'division-a' ? 'Aarav Shah' : 'Meera Patel',
          consecutiveDays: 3,
          from: '2026-12-02',
          to: '2026-12-04',
          href: `${reportHref}&division=${row.divisionId}`,
        })),
      });
    })
  );
}

it('opens exact assigned-class leave lists without a broad request and preserves total counts', async () => {
  serveTasks();
  const reads: URLSearchParams[] = [];
  mswServer.use(
    http.get('*/api/students/attendance/leaves', ({ request }) => {
      const query = new URL(request.url).searchParams;
      reads.push(query);
      const classB = query.get('divisionId') === 'division-b';
      return HttpResponse.json({
        totalCount: classB ? 2 : 1,
        items: Array.from({ length: classB ? 2 : 1 }, (_unused, index) => ({
          id: `${classB ? 'b' : 'a'}-${index}`,
          studentName: classB ? `Meera Patel ${index + 1}` : 'Aarav Shah',
          leaveTypeName: 'Sick leave',
          leaveDate: '2026-12-04',
          endDate: '2026-12-05',
          totalDays: 2,
        })),
      });
    })
  );

  mountAdmin(undefined, 'year=year-1&tab=tasks&queue=leave');
  expect(
    await screen.findByRole('button', { name: 'Pending leave requests, 3' }, { timeout: 10000 })
  ).toBeVisible();
  expect(await screen.findByText('Aarav Shah')).toBeVisible();
  expect(screen.getByText('1–1 of 1')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Search pending leave requests' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export page' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View requests' })).toHaveAttribute(
    'href',
    classes[0].pendingLeaveHref
  );
  expect(reads.at(-1)?.get('divisionId')).toBe('division-a');
  expect(reads.at(-1)?.get('status')).toBe('0');
  expect(reads.at(-1)?.has('identityKey')).toBe(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search pending leave requests' }), {
    target: { value: 'Aarav' },
  });
  await waitFor(() => expect(reads.at(-1)?.get('filterText')).toBe('Aarav'));
  expect(reads.at(-1)?.get('divisionId')).toBe('division-a');
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByRole('textbox', { name: 'Search pending leave requests' })).toHaveValue('');

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  fireEvent.click(
    within(await screen.findByRole('listbox')).getByRole('option', { name: 'Class 6 · B' })
  );
  expect(await screen.findByText('Meera Patel 1')).toBeVisible();
  expect(screen.getByText('1–2 of 2')).toBeVisible();
  expect(screen.queryByText('Aarav Shah')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View requests' })).toHaveAttribute(
    'href',
    classes[1].pendingLeaveHref
  );
  expect(reads.at(-1)?.get('educationMediumId')).toBe('medium-2');
  expect(reads.at(-1)?.get('standardId')).toBe('class-6');
  expect(reads.at(-1)?.get('divisionId')).toBe('division-b');
  expect(
    reads.every((query) => ['division-a', 'division-b'].includes(query.get('divisionId') ?? ''))
  ).toBe(true);
}, 30000);

it('retains assigned follow-up counts and exact attendance report destinations when switching class', async () => {
  serveTasks();
  mountAdmin(undefined, 'year=year-1&tab=tasks&queue=repeated-absences');
  expect(
    await screen.findByRole('button', { name: 'Repeated absences, 2' }, { timeout: 10000 })
  ).toBeVisible();
  expect(await screen.findByText('Aarav Shah')).toBeVisible();
  expect(screen.getByRole('link', { name: 'View attendance for Meera Patel' })).toHaveAttribute(
    'href',
    expect.stringContaining('division=division-b&view=picker&report=EligibleRegister')
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'My Classes' }));
  fireEvent.click(
    within(await screen.findByRole('listbox')).getByRole('option', { name: 'Class 5 · A' })
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Repeated absences, 1' })).toBeVisible()
  );
  expect(screen.queryByText('Meera Patel')).not.toBeInTheDocument();
  expect(screen.getByText('1–1 of 1')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Search student or class' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Below school target, 1' }));
  expect(await screen.findByText('60%')).toBeVisible();
  expect(screen.getByRole('link', { name: 'View attendance report' })).toHaveAttribute(
    'href',
    expect.stringContaining('belowTarget=1&division=division-a&view=picker&report=EligibleRegister')
  );
}, 30000);
