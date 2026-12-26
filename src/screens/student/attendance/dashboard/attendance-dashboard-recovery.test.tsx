import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { expectStudentErrorToast } from 'src/test/student-toast-test-fixture';

import StudentAttendanceDashboardScreen from './index';
import { renderAttendanceErrorRecovery } from '../attendance-toast-test-fixture';

const summary = vi.hoisted(() => ({
  retry: vi.fn(),
  historyArgs: vi.fn(),
  studentArgs: vi.fn(),
  studentRetry: vi.fn(),
  studentTotal: 1,
  studentFailure: false,
  failure: true,
  fetching: false,
  awaitingCurrentMonth: false,
}));
beforeEach(() => {
  summary.failure = true;
  summary.fetching = false;
  summary.awaitingCurrentMonth = false;
  summary.historyArgs.mockClear();
  summary.studentArgs.mockClear();
  summary.studentRetry.mockClear();
  summary.studentTotal = 1;
  summary.studentFailure = false;
});
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ globalState: { currentYear: { id: 'year' } } }),
}));
vi.mock('src/redux/student', () => ({
  useGetStudentAttendanceDashboardSummaryQuery: () => {
    const data = summary.failure
      ? undefined
      : {
          recordedDays: 1,
          expectedDays: 1,
          classes: [
            { standardId: 'class', name: '1', divisions: [{ divisionId: 'division', name: 'A' }] },
          ],
        };
    return {
      data,
      currentData: summary.awaitingCurrentMonth ? undefined : data,
      isLoading: false,
      isFetching: summary.fetching,
      isError: summary.failure,
      refetch: summary.retry,
    };
  },
  useGetStudentsByDivisionQuery: (input: { skipCount: number; maxResultCount: number }) => {
    summary.studentArgs(input);
    const data = summary.studentFailure ? undefined : {
      totalCount: summary.studentTotal,
      items: summary.studentTotal === 1 ? [{ studentId: 'student', studentName: 'Riya' }] : Array.from({ length: Math.min(input.maxResultCount, summary.studentTotal - input.skipCount) }, (_, index) => ({ studentId: `student-${input.skipCount + index + 1}`, studentName: `Student ${input.skipCount + index + 1}` })),
    };
    return { data, currentData: data, isLoading: false, isFetching: false, isError: summary.studentFailure, refetch: summary.studentRetry };
  },
  useGetStudentAttendanceHistoryQuery: (input: unknown) => {
    summary.historyArgs(input);
    return {
      data: { items: [{ date: '2026-11-06' }], totalCount: 1 },
      isLoading: false,
      isFetching: false,
    };
  },
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: () => <h1>Attendance Dashboard</h1>,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    label,
    value,
    format,
    onChange,
  }: {
    label: string;
    value: Dayjs | null;
    format?: string;
    onChange: (value: Dayjs) => void;
  }) => (
    <input
      aria-label={label}
      value={value?.format(format || 'MM/DD/YYYY') || ''}
      onChange={(event) => onChange(dayjs(event.target.value))}
    />
  ),
}));
vi.mock('src/components/student-popover', () => ({ default: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data }: { data: { date: string }[] }) => (
    <div>
      {data.map((row) => (
        <span key={row.date}>{row.date}</span>
      ))}
    </div>
  ),
}));

it('retries the attendance summary from its error toast without showing a successful empty state', async () => {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentAttendanceDashboardScreen />
    </ThemeProvider>
  );
  await expectStudentErrorToast('Attendance summary could not be loaded.');
  expect(screen.queryByText('No attendance summary found.')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  const recovery = renderAttendanceErrorRecovery();
  fireEvent.click(within(recovery.container).getByRole('button', { name: 'Retry' }));
  expect(summary.retry).toHaveBeenCalledOnce();
});

it('displays numeric history dates while retaining ISO history query boundaries and the month label', () => {
  summary.failure = false;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentAttendanceDashboardScreen />
    </ThemeProvider>
  );
  fireEvent.change(screen.getByLabelText('Select Month'), { target: { value: '2026-11-06' } });
  expect(screen.getByLabelText('Select Month')).toHaveValue('Nov');
  fireEvent.click(screen.getByRole('button', { name: 'View class 1, division A' }));
  fireEvent.click(screen.getByText('Riya'));
  expect(screen.getByText('06/11/2026')).toBeVisible();
  expect(screen.getByLabelText('Start Date')).toHaveValue('01/11/2026');
  expect(screen.getByLabelText('End Date')).toHaveValue('30/11/2026');
  expect(summary.historyArgs).toHaveBeenLastCalledWith(
    expect.objectContaining({
      studentId: 'student',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    })
  );
});

it('keeps current-month classes during a refresh and shows skeletons for a different month', () => {
  summary.failure = false;
  summary.fetching = true;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentAttendanceDashboardScreen />
    </ThemeProvider>
  );

  expect(screen.getByRole('region', { name: 'Attendance summary' })).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(screen.getByRole('button', { name: 'View class 1, division A' })).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

  summary.awaitingCurrentMonth = true;
  fireEvent.change(screen.getByLabelText('Select Month'), { target: { value: '2026-10-06' } });

  expect(screen.getByLabelText('Select Month')).toHaveValue('Oct');
  expect(screen.getByRole('status', { name: 'Loading attendance classes' })).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'View class 1, division A' })
  ).not.toBeInTheDocument();
  expect(screen.queryByText('No attendance summary found.')).not.toBeInTheDocument();
});

it('pages across all 40 students and distinguishes a failed list from an empty division', () => {
  summary.failure = false;
  summary.studentTotal = 40;
  const view = render(<ThemeProvider theme={createTheme(defaultSettings)}><StudentAttendanceDashboardScreen /></ThemeProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'View class 1, division A' }));
  expect(screen.getByText('Student 25')).toBeVisible();
  expect(screen.queryByText('Student 40')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));
  expect(summary.studentArgs).toHaveBeenLastCalledWith(expect.objectContaining({ skipCount: 25, maxResultCount: 25 }));
  expect(screen.getByText('Student 40')).toBeVisible();
  summary.studentFailure = true;
  view.rerender(<ThemeProvider theme={createTheme(defaultSettings)}><StudentAttendanceDashboardScreen /></ThemeProvider>);
  expect(screen.getByText('Students could not be loaded.')).toBeVisible();
  expect(screen.queryByText('No students found.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(summary.studentRetry).toHaveBeenCalledOnce();
});