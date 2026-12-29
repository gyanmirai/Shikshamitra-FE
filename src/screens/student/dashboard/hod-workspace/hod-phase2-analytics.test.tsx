import type {
  HodDashboardRow,
  HodStudentDashboard,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { HodPhase2Analytics } from './hod-phase2-analytics';

vi.mock('src/components/chart', () => ({
  Chart: ({
    series,
    options,
  }: {
    series: unknown;
    options: { xaxis: { categories: string[] } };
  }) => (
    <div data-testid="hod-chart" data-categories={JSON.stringify(options.xaxis.categories)}>
      {JSON.stringify(series)}
    </div>
  ),
  useChart: (options: unknown) => options,
}));

const math: HodDashboardRow = {
  standardId: 'class-7',
  standardName: 'Class 7',
  divisionId: 'division-a',
  divisionName: 'A',
  subjectId: 'math',
  subjectName: 'Mathematics',
  boardName: 'CBSE',
  mediumId: 'english',
  mediumName: 'English',
  completedChapters: 7,
  totalChapters: 10,
  behindChapters: 2,
  pendingEvaluations: 8,
};
const rows: HodDashboardRow[] = [
  math,
  {
    ...math,
    divisionId: 'division-b',
    divisionName: 'B',
    completedChapters: 2,
    totalChapters: 5,
    behindChapters: 0,
    pendingEvaluations: 1,
  },
  {
    ...math,
    subjectId: 'science-english',
    subjectName: 'Science',
    completedChapters: 3,
    totalChapters: 4,
    behindChapters: 1,
    pendingEvaluations: 1,
  },
  {
    ...math,
    standardId: 'class-8',
    standardName: 'Class 8',
    divisionId: 'division-c',
    divisionName: 'C',
    subjectId: 'science-hindi',
    subjectName: 'Science',
    boardName: 'State Board',
    mediumId: 'hindi',
    mediumName: 'Hindi',
    completedChapters: 1,
    totalChapters: 2,
    behindChapters: 0,
    pendingEvaluations: 3,
  },
];
const data: HodStudentDashboard = {
  departmentName: 'Science',
  schoolToday: '2026-12-29',
  date: '2026-12-29',
  attendanceAvailability: 'available',
  canViewAttendance: true,
  canViewProgress: true,
  canViewEvaluations: true,
  options: rows,
  rows,
  registers: [],
  attendanceTrend: [
    { date: '2026-12-25', expectedRegisters: 2, submittedRegisters: 1 },
    { date: '2026-12-26', expectedRegisters: 2, submittedRegisters: 2 },
    { date: '2026-12-27', expectedRegisters: 0, submittedRegisters: 0 },
  ],
};

function mount(value: HodStudentDashboard, search = '') {
  const onOpenClass = vi.fn();
  const onOpenRegisters = vi.fn();
  const onOpenTasks = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <HodPhase2Analytics
        data={value}
        refreshing={false}
        search={search}
        onOpenClass={onOpenClass}
        onOpenRegisters={onOpenRegisters}
        onOpenTasks={onOpenTasks}
      />
    </ThemeProvider>
  );
  return { onOpenClass, onOpenRegisters, onOpenTasks };
}

it('reconciles range coverage and per-subject bars to the authorized rows and opens the dated register action', async () => {
  const { onOpenRegisters, onOpenTasks } = mount(data);
  expect(
    within(screen.getByRole('group', { name: 'Registers submitted' })).getByText('3/4')
  ).toBeVisible();
  expect(
    within(screen.getByRole('group', { name: 'Chapters completed' })).getByText('13/21')
  ).toBeVisible();
  expect(
    within(screen.getByRole('group', { name: 'Chapters behind schedule' })).getByText('3')
  ).toBeVisible();
  expect(
    within(screen.getByRole('group', { name: 'Evaluations pending' })).getByText('13')
  ).toBeVisible();
  const [attendance, syllabus, evaluations] = screen.getAllByTestId('hod-chart');
  expect(JSON.parse(attendance.textContent ?? '')).toEqual([
    { name: 'Registers submitted', data: [1, 2, 0] },
    { name: 'Registers expected', data: [2, 2, 0] },
  ]);
  expect(JSON.parse(syllabus.getAttribute('data-categories') ?? '')).toEqual([
    'Mathematics',
    'Science · CBSE · English',
    'Science · State Board · Hindi',
  ]);
  expect(JSON.parse(syllabus.textContent ?? '')).toEqual([
    { name: 'Completed', data: [9, 3, 1] },
    { name: 'Remaining', data: [6, 1, 1] },
  ]);
  expect(JSON.parse(evaluations.textContent ?? '')).toEqual([
    { name: 'Pending evaluations', data: [9, 1, 3] },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'View evaluation backlog tasks' }));
  expect(onOpenTasks).toHaveBeenCalledWith('evaluations');
  fireEvent.click(screen.getByRole('button', { name: 'View register trend details' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Register coverage by date' }));
  expect(dialog.getByRole('row', { name: /25 Dec 2026.*1.*2/ })).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'View registers for 27 Dec 2026' })).toBeNull();
  fireEvent.click(dialog.getByRole('button', { name: 'View registers for 25 Dec 2026' }));
  expect(onOpenRegisters).toHaveBeenCalledWith('2026-12-25');
});

it('withholds unknown range totals and denied evaluation data while keeping contextual overdue rows actionable', () => {
  const { onOpenClass } = mount(
    {
      ...data,
      canViewEvaluations: false,
      attendanceTrend: [
        { date: '2026-12-25', expectedRegisters: 2, submittedRegisters: 1 },
        { date: '2026-12-26', expectedRegisters: null, submittedRegisters: null },
      ],
    },
    'science'
  );
  expect(
    within(screen.getByRole('group', { name: 'Registers submitted' })).getByText('—')
  ).toBeVisible();
  expect(screen.getByText('Register coverage is unavailable for some dates.')).toBeVisible();
  expect(screen.queryByRole('group', { name: 'Evaluations pending' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'View evaluation backlog tasks' })).toBeNull();
  expect(JSON.parse(screen.getAllByTestId('hod-chart')[0].textContent ?? '')).toEqual([
    { name: 'Registers submitted', data: [1, null] },
    { name: 'Registers expected', data: [2, null] },
  ]);
  expect(
    screen.queryByRole('button', { name: /View overdue chapters for .*Mathematics/ })
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /View overdue chapters for .*Science/ }));
  expect(onOpenClass).toHaveBeenCalledWith(rows[2]);
});
