import dayjs from 'dayjs';
import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AdminDashboardBirthdays, useAdminDashboardBirthdays } from './admin-dashboard-birthdays';

const mocks = vi.hoisted(() => ({
  hook: vi.fn(),
  refetch: vi.fn(),
  error: undefined as { status: number } | undefined,
}));

vi.mock('src/components/custom-date-range-picker', () => ({
  CustomDateRangePicker: ({
    onChange,
  }: Pick<import('src/components/custom-date-range-picker').DateRangePickerProps, 'onChange'>) => (
    <button type="button" onClick={() => onChange?.([dayjs('2026-12-03'), dayjs('2026-12-09')])}>
      Apply birthday dates
    </button>
  ),
}));

vi.mock('../../records/use-birthday-school-day', () => ({
  useBirthdaySchoolDay: () => '2026-12-02',
}));
vi.mock('src/redux/student/records/student-birthdays-api', () => ({
  useGetStudentBirthdaysQuery: (params: unknown, options: unknown) => {
    mocks.hook(params, options);
    return {
      isFetching: false,
      isError: !!mocks.error,
      error: mocks.error,
      refetch: mocks.refetch,
      currentData: {
        items: [
          {
            studentId: 'student1',
            studentName: 'Example Student',
            standardName: 'Class 5',
            divisionName: 'A',
          },
        ],
      },
    };
  },
}));

const birthdaysHref = '/student/records/birthdays?dashboard=birthdays&year=year1&class=class1';

function Preview({ allowed = true }: { allowed?: boolean }) {
  const query = useAdminDashboardBirthdays({
    identityKey: 'actor:tenant:permissions',
    academicYearId: 'year1',
    scope: { standardId: 'class1' },
    enabled: allowed,
  });
  return (
    <AdminDashboardBirthdays query={query} birthdaysHref={allowed ? birthdaysHref : undefined} />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.error = undefined;
});

it('uses a bounded scoped Today query partitioned by identity and school day', () => {
  render(<Preview />);
  expect(mocks.hook).toHaveBeenCalledWith(
    {
      identityKey: 'actor:tenant:permissions',
      academicYearId: 'year1',
      standardId: 'class1',
      schoolDayKey: '2026-12-02',
      period: 'today',
      skipCount: 0,
      maxResultCount: 8,
    },
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByText('Example Student')).toBeVisible();
  expect(screen.getByText('Class 5 · A')).toBeVisible();
  const showMore = screen.getByRole('link', { name: 'Show more birthdays' });
  expect(showMore).toHaveAttribute('href', birthdaysHref);
  expect(showMore).toHaveTextContent('Show more');
  expect(screen.queryByRole('link', { name: /^Open/ })).toBeNull();
});

it('hides the preview and its link when birthday permission is absent', () => {
  render(<Preview allowed={false} />);
  expect(mocks.hook).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ skip: true })
  );
  expect(screen.queryByText('Example Student')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Show more birthdays' })).toBeNull();
});

it('queries and opens the same scoped birthday date range after Apply', () => {
  render(<Preview />);
  fireEvent.click(screen.getByRole('button', { name: 'Apply birthday dates' }));
  expect(mocks.hook).toHaveBeenLastCalledWith(
    expect.objectContaining({
      period: 'custom',
      startDate: '2026-12-03',
      endDate: '2026-12-09',
      standardId: 'class1',
    }),
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByRole('heading', { name: 'Birthdays' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Show more birthdays' })).toHaveAttribute(
    'href',
    `${birthdaysHref}&period=custom&startDate=2026-12-03&endDate=2026-12-09`
  );
});

it('hides previously cached names on server denial and allows recovery from transport errors', () => {
  mocks.error = { status: 403 };
  const view = render(<Preview />);
  expect(screen.queryByText('Example Student')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Show more birthdays' })).toBeNull();

  mocks.error = { status: 500 };
  view.rerender(<Preview />);
  expect(screen.queryByText('Example Student')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(mocks.refetch).toHaveBeenCalledOnce();
});
