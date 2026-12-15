import type { StudentDashboardAttendanceToday } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { vi, it, expect } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { AdminDashboardAttendance } from './admin-dashboard-attendance';

vi.mock('src/components/chart', () => ({
  Chart: ({
    type,
    series,
    options,
  }: {
    type: string;
    series: number[];
    options: { plotOptions: { pie: { donut: { labels: { total: { show: boolean } } } } } };
  }) => (
    <span
      data-testid="attendance-chart"
      data-shared-total={options.plotOptions.pie.donut.labels.total.show}
    >
      {[type, ...series].join(',')}
    </span>
  ),
  useChart: (options: unknown) => options,
}));

const today = {
  schoolDate: '2026-12-02',
  schoolToday: '2026-12-02',
  availability: 'available',
  provisional: false,
  expected: 52,
  submitted: 38,
  draft: 5,
  missing: 9,
  review: 2,
  href: '/student/attendance/take-attendance?dashboard=pending-registers&year=year&date=2026-12-02',
} satisfies StudentDashboardAttendanceToday;

function renderAttendance(
  attendanceToday: StudentDashboardAttendanceToday,
  date?: string,
  onDateChange = vi.fn()
) {
  return render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdminDashboardAttendance
        date={date}
        onDateChange={onDateChange}
        query={{
          currentData: {
            key: 'attendance',
            academicYearId: 'year',
            generatedAt: '2026-12-02T00:00:00Z',
            description: '',
            metrics: [],
            classStrength: [],
            attendanceToday,
          },
          isError: false,
          isFetching: false,
          isUninitialized: false,
          refetch: vi.fn(),
        }}
      />
    </LocalizationProvider>
  );
}

it('shows three exclusive register buckets and describes review as a subset of submitted', () => {
  renderAttendance(today);
  expect(screen.getByTestId('attendance-chart')).toHaveTextContent('donut,38,5,9');
  expect(screen.getByTestId('attendance-chart')).toHaveAttribute('data-shared-total', 'false');
  expect(screen.getByText('38 / 52')).toBeVisible();
  expect(screen.getByText('2 submitted registers need review')).toBeVisible();
  const openRegisters = screen.getByRole('link', { name: 'Open pending registers' });
  expect(openRegisters).toHaveAttribute('href', today.href);
  expect(openRegisters.textContent?.trim()).toBe('Open');
});

it('explains a day with no expected attendance instead of drawing a zero donut', () => {
  renderAttendance({
    ...today,
    availability: 'noExpected',
    expected: 0,
    submitted: 0,
    draft: 0,
    missing: 0,
    review: 0,
  });
  expect(screen.getByText('No attendance registers')).toBeVisible();
  expect(screen.getByText('Choose another date to check its registers.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open pending registers' })).toHaveAttribute(
    'href',
    today.href
  );
  expect(screen.queryByTestId('attendance-chart')).toBeNull();
});

it('explains an out-of-year selection without a register link', () => {
  renderAttendance({ ...today, availability: 'outsideYear', expected: null });
  expect(screen.getByText('Choose a date within the selected academic year.')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open pending registers' })).toBeNull();
});

it('navigates to another month and only changes attendance when a day is selected', async () => {
  const onDateChange = vi.fn();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('pointer: fine') || query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  try {
    renderAttendance({ ...today, provisional: true }, '2026-12-02', onDateChange);
    expect(screen.queryByText(/School date|summary is provisional/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Choose date/ }));
    expect(await screen.findByRole('gridcell', { name: '3' })).toBeDisabled();
    fireEvent.click(await screen.findByRole('button', { name: 'Previous month' }));
    expect(onDateChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('gridcell', { name: '15' }));
    expect(onDateChange).toHaveBeenCalledWith('2026-11-15');
  } finally {
    vi.unstubAllGlobals();
  }
});
