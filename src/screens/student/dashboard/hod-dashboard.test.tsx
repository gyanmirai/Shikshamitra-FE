import type {
  HodDashboardRow,
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { parseDateOnly } from 'src/utils/date-only';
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
const neha = { id: 'neha', name: 'Neha Patel' };
const amit = { id: 'amit', name: 'Amit Desai' };
const meera = { id: 'meera', name: 'Meera Shah' };
const rows: HodDashboardRow[] = [
  {
    ...shared,
    ...class8a,
    ...science,
    teachers: [neha],
    behindChapters: 1,
    behindChapterItems: [{ id: 'ch1', title: 'Matter' }],
    pendingEvaluations: 4,
    pendingTasks: [
      { id: 'lab', title: 'Lab report', kind: 'assignment', pendingCount: 3 },
      { id: 'review', title: 'Chapter review', kind: 'homework', pendingCount: 1 },
    ],
  },
  {
    ...shared,
    ...class8a,
    ...english,
    teachers: [meera],
    behindChapters: 0,
    behindChapterItems: [],
    pendingEvaluations: 0,
  },
  {
    ...shared,
    ...class8b,
    ...science,
    teachers: [neha],
    behindChapters: 0,
    behindChapterItems: [],
    pendingEvaluations: 0,
  },
  {
    ...shared,
    ...class9c,
    ...science,
    teachers: [amit],
    behindChapters: 2,
    behindChapterItems: [
      { id: 'ch2', title: 'Forces' },
      { id: 'ch3', title: 'Motion' },
    ],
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
      const selectedDate = params.get('date') ?? date;
      const registers: HodDashboardRegister[] = (
        [
          {
            standardId: 'class-8',
            divisionId: 'a',
            status: 'draft',
            provisional: false,
            href: registerHref.replace(date, selectedDate),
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
      ).filter((register) => filtered.some((row) => row.divisionId === register.divisionId));
      const from = parseDateOnly(params.get('from'));
      const to = parseDateOnly(params.get('to'));
      const attendanceTrend =
        from && to && !to.isBefore(from)
          ? Array.from({ length: to.diff(from, 'day') + 1 }, (_, day) => ({
              date: from.add(day, 'day').format('YYYY-MM-DD'),
              expectedRegisters: registers.length,
              submittedRegisters: registers.filter(
                (register) => register.status === 'review' || register.status === 'submitted'
              ).length,
            }))
          : [];
      return HttpResponse.json({
        departmentName: 'Science',
        schoolToday: date,
        date: selectedDate,
        attendanceAvailability: 'available',
        canViewAttendance: true,
        canViewProgress: true,
        canViewEvaluations,
        options: availableRows,
        reportingTeachers: [
          ...new Map(
            filtered.flatMap((row) => row.teachers ?? []).map((teacher) => [teacher.id, teacher])
          ).values(),
        ],
        attendanceTrend,
        rows: canViewEvaluations
          ? filtered
          : filtered.map((row) => ({
              ...row,
              pendingEvaluations: null,
              pendingTasks: null,
            })),
        registers,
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
  expect(screen.getByRole('button', { name: 'View reporting teachers (3)' })).toBeVisible();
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
  fireEvent.click(screen.getByRole('button', { name: 'View reporting teachers (1)' }));
  const teachers = within(await screen.findByRole('dialog', { name: 'Reporting Teachers' }));
  expect(teachers.getAllByRole('row')).toHaveLength(2);
  expect(teachers.getByText('Neha Patel')).toBeVisible();
  fireEvent.keyDown(teachers.getByRole('table'), { key: 'Escape' });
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
  expect(await screen.findByRole('tab', { name: 'Tasks' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  const evaluations = within(
    await screen.findByRole('table', { name: 'Pending evaluations table' })
  );
  expect(evaluations.getAllByRole('row')).toHaveLength(3);
  expect(evaluations.getByRole('cell', { name: '3' })).toBeVisible();
  expect(evaluations.getByRole('cell', { name: '1' })).toBeVisible();
  fireEvent.click(evaluations.getByRole('button', { name: /View details for Lab report/ }));
  const details = within(await screen.findByRole('dialog', { name: /Class 8.*A.*Science/ }));
  expect(details.getByText('Pending Evaluations (4)')).toBeVisible();
  expect(details.getByText('Lab report')).toBeVisible();
  expect(details.getByText('Chapter review')).toBeVisible();
  expect(details.getByText('3')).toBeVisible();
  expect(details.getByText('1')).toBeVisible();
}, 30_000);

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
}, 30_000);

it('keeps a denied evaluation metric unavailable and omits its action', async () => {
  serveHod([], false);
  mountAdmin(adminPermissions, 'year=year-1');
  const card = within(await screen.findByRole('group', { name: 'Evaluations pending' }));
  await card.findByLabelText('Unavailable');
  expect(screen.queryByRole('button', { name: /View evaluations/ })).not.toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'View syllabus' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'View syllabus' }));
  const syllabus = within(
    await screen.findByRole('table', { name: 'Chapters behind schedule table' })
  );
  expect(syllabus.getAllByRole('row')).toHaveLength(4);
  expect(syllabus.queryByRole('row', { name: /Class 8.*B/ })).not.toBeInTheDocument();
  fireEvent.click(syllabus.getByRole('button', { name: /View details for Matter/ }));
  const details = within(await screen.findByRole('dialog', { name: /Class 8.*A.*Science/ }));
  expect(details.getByText('Matter')).toBeVisible();
  expect(details.getByText('Neha Patel')).toBeVisible();
  expect(details.queryByText(/Pending Evaluations/)).not.toBeInTheDocument();
});

it('uses the same scope for Analytics and opens the actual selected date register list', async () => {
  const reads: URLSearchParams[] = [];
  serveHod(reads);
  mountAdmin(adminPermissions, 'year=year-1&tab=analytics');
  const coverage = await screen.findByRole(
    'group',
    { name: 'Registers submitted' },
    { timeout: 10000 }
  );
  expect(within(coverage).getByText('7/21')).toBeVisible();
  expect(reads.at(-1)?.get('from')).toBe('2026-12-02');
  expect(reads.at(-1)?.get('to')).toBe(date);
  select('Subject', 'Science');
  await screen.findByText('7/21');
  select('Class', 'Class 8');
  await screen.findByText('7/14');
  select('Division', 'A');
  expect(await screen.findByText('0/7')).toBeVisible();
  expect(reads.at(-1)?.get('divisionId')).toBe('a');
  fireEvent.click(screen.getByRole('button', { name: 'View range register details' }));
  const daily = within(await screen.findByRole('dialog', { name: 'Register coverage by date' }));
  expect(daily.getAllByRole('row')).toHaveLength(9);
  fireEvent.click(daily.getByRole('button', { name: 'View registers for 2 Dec 2026' }));
  const dated = within(
    await screen.findByRole('dialog', { name: 'Attendance Registers · 2 Dec 2026' })
  );
  expect(dated.getAllByRole('row')).toHaveLength(2);
  expect(dated.getByRole('link', { name: /Open attendance register/ })).toHaveAttribute(
    'href',
    registerHref.replace(date, '2026-12-02')
  );
  expect(reads.at(-1)?.get('date')).toBe('2026-12-02');
  expect(reads.at(-1)?.get('divisionId')).toBe('a');
  expect(reads.at(-1)?.get('from')).toBeNull();
  fireEvent.keyDown(dated.getByRole('table'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  expect(await screen.findByText('0/7')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Open calendar for Attendance dates' }));
  fireEvent.click(await screen.findByText('Last 30 days'));
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(await screen.findByText('0/30')).toBeVisible();
  expect(reads.at(-1)?.get('from')).toBe('2026-11-09');
  expect(reads.at(-1)?.get('to')).toBe(date);
  expect(reads.at(-1)?.get('divisionId')).toBe('a');
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(await screen.findByText('30/90')).toBeVisible();
  expect(reads.at(-1)?.has('divisionId')).toBe(false);
  expect(reads.at(-1)?.get('from')).toBe('2026-11-09');
}, 60_000);
