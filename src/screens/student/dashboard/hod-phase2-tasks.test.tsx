import type {
  HodDashboardRow,
  HodStudentDashboard,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { screen, render, within, fireEvent } from '@testing-library/react';

import { HodPhase2Tasks } from './hod-workspace/hod-phase2-tasks';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

const date = '2026-12-08';
const registerHref = `/student/attendance/take-attendance?year=year-1&division=a&date=${date}`;
const science: HodDashboardRow = {
  standardId: 'class-7',
  standardName: 'Class 7',
  divisionId: 'a',
  divisionName: 'A',
  subjectId: 'science',
  subjectName: 'Science',
  mediumId: 'english',
  boardName: 'CBSE',
  mediumName: 'English',
  completedChapters: 5,
  totalChapters: 8,
  behindChapters: 1,
  behindChapterItems: [{ id: 'cells', title: 'Cells', dueDate: '2026-12-01' }],
  pendingEvaluations: 3,
  pendingTasks: [{ id: 'lab', title: 'Lab report', kind: 'assignment', pendingCount: 3 }],
  teachers: [{ id: 'teacher-1', name: 'Neha Patel' }],
};
const maths: HodDashboardRow = {
  ...science,
  subjectId: 'maths',
  subjectName: 'Mathematics',
  behindChapters: 0,
  behindChapterItems: [],
  pendingEvaluations: 2,
  pendingTasks: [
    { id: 'fractions', title: 'Fractions practice', kind: 'homework', pendingCount: 2 },
  ],
  teachers: [{ id: 'teacher-2', name: 'Rohan Shah' }],
};
const english: HodDashboardRow = {
  ...science,
  divisionId: 'b',
  divisionName: 'B',
  subjectId: 'english',
  subjectName: 'English',
  behindChapters: 1,
  behindChapterItems: [{ id: 'reading', title: 'Reading skills' }],
  pendingEvaluations: 4,
  pendingTasks: [{ id: 'book', title: 'Book review', kind: 'homework', pendingCount: 4 }],
  teachers: [{ id: 'teacher-3', name: 'Meera Patel' }],
};

const team: HodStudentDashboard = {
  departmentName: 'Science',
  schoolToday: date,
  date,
  canViewAttendance: true,
  canViewProgress: true,
  canViewEvaluations: true,
  attendanceAvailability: 'available',
  options: [science, maths, english],
  rows: [science, maths, english],
  registers: [
    {
      standardId: science.standardId,
      divisionId: 'a',
      status: 'draft',
      provisional: false,
      href: registerHref,
    },
    {
      standardId: science.standardId,
      divisionId: 'b',
      status: 'missing',
      provisional: false,
      href: null,
    },
    {
      standardId: science.standardId,
      divisionId: 'outside',
      status: 'missing',
      provisional: false,
      href: null,
    },
  ],
};

const theme = createTheme(defaultSettings);

it('shows exact task counts and leaves only scoped records and actions after filtering', () => {
  const onOpenClass = vi.fn();
  const onQueueChange = vi.fn();
  const onOpenRegisters = vi.fn();
  const view = (data: HodStudentDashboard, queue: string, search = '') => (
    <ThemeProvider theme={theme}>
      <HodPhase2Tasks
        data={data}
        refreshing={false}
        queue={queue}
        onQueueChange={onQueueChange}
        search={search}
        priority="all"
        onOpenClass={onOpenClass}
        onOpenRegisters={onOpenRegisters}
      />
    </ThemeProvider>
  );
  const { rerender } = render(view(team, 'registers'));
  expect(screen.getByRole('button', { name: 'Registers to submit, 2' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Chapters behind schedule, 2' })).toBeVisible();
  const evaluations = screen.getByRole('button', { name: 'Evaluations pending, 9' });
  expect(evaluations).toBeVisible();
  const registerTable = screen.getByRole('table', { name: 'Registers to submit table' });
  expect(within(registerTable).getAllByRole('row')).toHaveLength(3);
  expect(screen.getByRole('textbox', { name: 'Search task records' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  expect(
    within(registerTable).getByRole('link', { name: 'Open attendance register for Class 7 · A' })
  ).toHaveAttribute('href', registerHref);
  fireEvent.click(
    within(registerTable).getByRole('button', { name: 'View register status for Class 7 · B' })
  );
  expect(onOpenClass).toHaveBeenLastCalledWith(english);
  fireEvent.click(screen.getByRole('button', { name: 'View registers' }));
  expect(onOpenRegisters).toHaveBeenCalledOnce();
  fireEvent.click(evaluations);
  expect(onQueueChange).toHaveBeenLastCalledWith('evaluations');

  rerender(view(team, 'evaluations'));
  expect(screen.getByText('3 tasks · 9 pending evaluations')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Search task records' }), {
    target: { value: 'Fractions' },
  });
  expect(screen.getByText('1 task · 2 pending evaluations')).toBeVisible();
  expect(screen.queryByText('Lab report')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByText('3 tasks · 9 pending evaluations')).toBeVisible();
  rerender(view(team, 'evaluations', 'Neha Patel'));
  const evaluationTable = screen.getByRole('table', { name: 'Pending evaluations table' });
  expect(within(evaluationTable).getByText('Lab report')).toBeVisible();
  expect(within(evaluationTable).queryByText('Book review')).not.toBeInTheDocument();
  expect(screen.getByText('1 task · 3 pending evaluations')).toBeVisible();
  fireEvent.click(
    within(evaluationTable).getByRole('button', {
      name: 'View details for Lab report, Class 7 · A, Science',
    })
  );
  expect(onOpenClass).toHaveBeenLastCalledWith(science);

  // The API sends the new selection's rows. Stale register options from a wider scope are not shown.
  rerender(view({ ...team, rows: [science] }, 'syllabus'));
  expect(screen.getByRole('button', { name: 'Registers to submit, 1' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Chapters behind schedule, 1' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Evaluations pending, 3' })).toBeVisible();
  const chapterTable = screen.getByRole('table', { name: 'Chapters behind schedule table' });
  expect(within(chapterTable).getByText('Cells')).toBeVisible();
  expect(within(chapterTable).queryByText('Reading skills')).not.toBeInTheDocument();
  expect(within(chapterTable).getByText('1 Dec 2026')).toBeVisible();
  fireEvent.click(
    within(chapterTable).getByRole('button', {
      name: 'View details for Cells, Class 7 · A, Science',
    })
  );
  expect(onOpenClass).toHaveBeenLastCalledWith(science);
});

it('withholds inaccessible queues and reports unavailable legacy detail truthfully', () => {
  render(
    <ThemeProvider theme={theme}>
      <HodPhase2Tasks
        data={{
          ...team,
          canViewAttendance: false,
          canViewEvaluations: false,
          rows: [{ ...science, behindChapterItems: undefined }],
        }}
        refreshing={false}
        queue="evaluations"
        onQueueChange={vi.fn()}
        search=""
        priority="all"
        onOpenClass={vi.fn()}
        onOpenRegisters={vi.fn()}
      />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: /registers to submit/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /evaluations pending/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Chapters behind schedule, 1' })).toBeVisible();
  expect(screen.getByText('Details are unavailable')).toBeVisible();
  expect(screen.queryByRole('button', { name: /view details/i })).not.toBeInTheDocument();
});
