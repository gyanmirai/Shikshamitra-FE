import type {
  HodDashboardRow,
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { mountAdmin, adminContext, adminPermissions } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const date = '2026-12-08';
const registerHref =
  '/student/attendance/take-attendance?year=year-1&board=cbse&medium=english&class=class-8&division=a&date=2026-12-08';

const shared = {
  mediumId: 'english',
  boardName: 'CBSE',
  mediumName: 'English',
  completedChapters: 2,
  totalChapters: 4,
};
const class8a = {
  standardId: 'class-8',
  standardName: 'Class 8',
  divisionId: 'a',
  divisionName: 'A',
};
const class8b = { ...class8a, divisionId: 'b', divisionName: 'B' };
const class9c = {
  standardId: 'class-9',
  standardName: 'Class 9',
  divisionId: 'c',
  divisionName: 'C',
};
const science = { subjectId: 'science', subjectName: 'Science' };
const english = { subjectId: 'english', subjectName: 'English' };
const rows: HodDashboardRow[] = [
  {
    ...shared,
    ...class8a,
    ...science,
    behindChapters: 1,
    pendingEvaluations: 4,
    pendingTasks: [
      { id: 'lab', title: 'Lab report', kind: 'assignment', pendingCount: 3 },
      { id: 'review', title: 'Chapter review', kind: 'homework', pendingCount: 1 },
    ],
  },
  { ...shared, ...class8a, ...english, behindChapters: 0, pendingEvaluations: 0 },
  { ...shared, ...class8b, ...science, behindChapters: 0, pendingEvaluations: 0 },
  {
    ...shared,
    ...class9c,
    ...science,
    behindChapters: 2,
    pendingEvaluations: 3,
    pendingTasks: [{ id: 'reading', title: 'Reading notes', kind: 'homework', pendingCount: 3 }],
  },
];

function serveHod(reads: URLSearchParams[], canViewEvaluations = true, getRows = () => rows) {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'hod' })
    ),
    http.get('*/api/students/dashboard/hod', ({ request }) => {
      const params = new URL(request.url).searchParams;
      reads.push(params);
      const availableRows = getRows();
      const filtered = availableRows.filter((row) =>
        (['subjectId', 'standardId', 'divisionId'] as const).every(
          (key) => !params.has(key) || params.get(key) === row[key]
        )
      );
      return HttpResponse.json({
        departmentName: 'Science',
        schoolToday: date,
        date: params.get('date') ?? date,
        attendanceAvailability: 'available',
        canViewAttendance: true,
        canViewProgress: true,
        canViewEvaluations,
        options: availableRows,
        rows: canViewEvaluations
          ? filtered
          : filtered.map((row) => ({
              ...row,
              pendingEvaluations: null,
              pendingTasks: null,
            })),
        registers: (
          [
            {
              standardId: 'class-8',
              divisionId: 'a',
              status: 'draft',
              provisional: false,
              href: registerHref,
            },
            {
              standardId: 'class-8',
              divisionId: 'b',
              status: 'review',
              provisional: false,
              href: null,
            },
            {
              standardId: 'class-9',
              divisionId: 'c',
              status: 'missing',
              provisional: false,
              href: null,
            },
          ] satisfies HodDashboardRegister[]
        ).filter((register) => filtered.some((row) => row.divisionId === register.divisionId)),
      } satisfies HodStudentDashboard);
    })
  );
}

function select(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: option }));
}

it('uses exact assignment filters and matches attendance and evaluation drilldown counts', async () => {
  const reads: URLSearchParams[] = [];
  serveHod(reads);
  mountAdmin(adminPermissions, 'year=year-1');

  expect(await screen.findByRole('button', { name: 'View classes in scope (3)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'View registers (2)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'View evaluations (7)' })).toBeVisible();
  expect(
    screen.getByRole('progressbar', { name: 'Attendance register submission progress' })
  ).toHaveAttribute('aria-valuetext', '1 of 3 registers submitted');

  fireEvent.click(screen.getByRole('button', { name: 'View classes in scope (3)' }));
  const classes = within(await screen.findByRole('dialog', { name: 'Classes in Scope' }));
  expect(classes.getAllByRole('row')).toHaveLength(4);
  expect(classes.getByRole('row', { name: /Class 8.*A.*Science.*English/ })).toBeVisible();
  fireEvent.keyDown(classes.getByRole('table'), { key: 'Escape' });

  fireEvent.click(screen.getByRole('button', { name: 'View registers (2)' }));
  const allPending = within(await screen.findByRole('dialog', { name: 'Registers to Submit' }));
  expect(allPending.getAllByRole('row')).toHaveLength(3);
  expect(allPending.queryByText('Needs review')).not.toBeInTheDocument();
  fireEvent.keyDown(allPending.getByRole('table'), { key: 'Escape' });

  select('Subject', 'Science');
  expect(await screen.findByRole('button', { name: 'View classes in scope (3)' })).toBeVisible();
  expect(screen.queryByRole('row', { name: /Class 8.*English/ })).not.toBeInTheDocument();
  expect(reads.at(-1)?.get('subjectId')).toBe('science');

  select('Class', 'Class 8');
  expect(await screen.findByRole('button', { name: 'View classes in scope (2)' })).toBeVisible();
  expect(reads.at(-1)?.get('standardId')).toBe('class-8');

  select('Division', 'A');
  expect(await screen.findByRole('button', { name: 'View classes in scope (1)' })).toBeVisible();
  expect(Object.fromEntries(reads.at(-1) ?? [])).toEqual({
    academicYearId: 'year-1',
    subjectId: 'science',
    standardId: 'class-8',
    divisionId: 'a',
  });
  expect(
    screen.getByRole('progressbar', { name: 'Attendance register submission progress' })
  ).toHaveAttribute('aria-valuetext', '0 of 1 register submitted');

  fireEvent.click(screen.getByRole('button', { name: 'View registers (1)' }));
  const registers = within(await screen.findByRole('dialog', { name: 'Registers to Submit' }));
  expect(registers.getAllByRole('row')).toHaveLength(2);
  expect(registers.getByRole('row', { name: /Class 8.*A.*Draft/ })).toBeVisible();
  expect(registers.getByRole('link', { name: /Open attendance register/ })).toHaveAttribute(
    'href',
    registerHref
  );
  fireEvent.keyDown(registers.getByRole('table'), { key: 'Escape' });

  fireEvent.click(screen.getByRole('button', { name: 'View evaluations (4)' }));
  const evaluations = within(screen.getByRole('table', { name: 'Evaluations pending table' }));
  expect(evaluations.getAllByRole('row')).toHaveLength(2);
  expect(evaluations.getByRole('cell', { name: '4' })).toBeVisible();
  fireEvent.click(evaluations.getByRole('button', { name: /Open class details/ }));
  const details = within(await screen.findByRole('dialog', { name: /Class 8.*A.*Science/ }));
  expect(details.getByText('Pending Evaluations (4)')).toBeVisible();
  expect(details.getByText('Lab report')).toBeVisible();
  expect(details.getByText('Chapter review')).toBeVisible();
  expect(details.getByText('3')).toBeVisible();
  expect(details.getByText('1')).toBeVisible();
}, 12_000);

it('clears a subject and its dependent filters when that assignment leaves the team', async () => {
  const reads: URLSearchParams[] = [];
  let available = rows;
  serveHod(reads, true, () => available);
  mountAdmin(adminPermissions, 'year=year-1');

  await screen.findByRole('button', { name: 'View classes in scope (3)' });
  select('Subject', 'Science');
  await screen.findByRole('button', { name: 'View classes in scope (3)' });
  select('Class', 'Class 9');
  await screen.findByRole('button', { name: 'View classes in scope (1)' });
  select('Division', 'C');
  await waitFor(
    () => {
      expect(reads.at(-1)?.get('divisionId')).toBe('c');
      expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
    },
    { timeout: 5_000 }
  );

  available = rows.filter((row) => row.subjectId === 'english');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(
    await screen.findByRole('row', { name: /Class 8.*A.*English/ }, { timeout: 5_000 })
  ).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Subject' })).toHaveTextContent('All subjects');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('All classes');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('All divisions');
  expect(Object.fromEntries(reads.at(-1) ?? [])).toEqual({ academicYearId: 'year-1' });
}, 12_000);

it('keeps a denied evaluation metric unavailable and omits its action', async () => {
  serveHod([], false);
  mountAdmin(adminPermissions, 'year=year-1');
  const card = within(await screen.findByRole('group', { name: 'Evaluations pending' }));
  await card.findByLabelText('Unavailable');
  expect(screen.queryByRole('button', { name: /View evaluations/ })).not.toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'View syllabus' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'View syllabus' }));
  const syllabus = within(screen.getByRole('table', { name: 'Syllabus progress to review table' }));
  expect(syllabus.getAllByRole('row')).toHaveLength(3);
  expect(syllabus.queryByRole('row', { name: /Class 8.*B/ })).not.toBeInTheDocument();
});
