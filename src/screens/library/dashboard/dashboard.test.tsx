import { it, vi, expect, beforeEach } from 'vitest';
import DashboardPage from 'src/app/(auth-route)/library/dashboard/page';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { mapLibraryDashboardOverviewDto } from 'src/redux/library/library-adapters';

import { reservationWrapper } from '../BookList/Components/BookView/reservation-test-fixture';

const query = vi.hoisted(() => vi.fn());
vi.mock('src/redux/library/dashboard-api', () => ({ useGetLibraryDashboardOverviewQuery: query }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/chart', () => ({
  Chart: () => <div>Weekly chart loaded</div>,
  useChart: (options: unknown) => options,
}));

const payload = {
  academicYearId: 'year-id',
  schoolAsOfDate: '2026-12-30',
  schoolDateSource: 'ConfirmedLibraryClock',
  unknownIssueDateCount: 1,
  unknownReturnDateCount: 0,
  circulation: { issuesToday: 7, returnsToday: 2, issuesThisWeek: 7, returnsThisWeek: 2 },
  weeklyCirculation: [{ date: '2026-12-30T00:00:00', label: 'Wed', issued: 7, returned: 2 }],
  categoryDistribution: [{ categoryName: 'Reference', bookCount: 5, copyCount: 17 }],
  popularBooks: [{ title: 'Clouds & Rain', issueCount: 3 }],
};

const refresh = vi.fn();
beforeEach(() => {
  refresh.mockClear();
  query.mockReturnValue({ currentData: mapLibraryDashboardOverviewDto(payload), refetch: refresh });
});

it('shows dated activity and actual distribution with one overview and no unauthorized drills', async () => {
  render(<DashboardPage />, reservationWrapper(['Library.Dashboard.View']));
  expect(query).toHaveBeenCalledWith(
    { academicYearId: 'year-id' },
    { skip: false, refetchOnMountOrArgChange: true }
  );
  expect(screen.getByRole('heading', { name: 'Circulation Overview' })).toBeVisible();
  expect(screen.getByText('9 confirmed')).toBeVisible();
  expect(screen.getByText(/1 issue date/)).toBeVisible();
  expect(screen.getByText('Reference').closest('tr')).toHaveTextContent('17');
  expect(screen.queryByRole('link', { name: 'Clouds & Rain' })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Library actions' })).toBeNull();
  expect(screen.queryByText('Weekly chart loaded')).toBeNull();
  const daily = screen.getByRole('table', { name: 'Daily circulation' });
  expect(within(daily).getByText('7')).toBeVisible();
  expect(within(daily).getByText('2')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show chart' }));
  expect(await screen.findByText('Weekly chart loaded')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Daily figures' }));
  expect(screen.getByRole('table', { name: 'Daily circulation' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(refresh).toHaveBeenCalledOnce();
});

it('keeps real zero days and hides stale data when the response is for another year', () => {
  const day = { ...payload.weeklyCirculation[0], issued: 0, returned: 0 };
  const data = mapLibraryDashboardOverviewDto({
    ...payload,
    weeklyCirculation: [day],
    circulation: {},
  });
  query.mockReturnValue({ currentData: data });
  const view = render(<DashboardPage />, reservationWrapper(['Library.Dashboard.View']));
  expect(
    within(screen.getByRole('table', { name: 'Daily circulation' })).getAllByText('0')
  ).toHaveLength(2);
  query.mockReturnValue({ currentData: { ...data, academicYearId: 'other' } });
  view.rerender(<DashboardPage />);
  expect(screen.queryByText('Clouds & Rain')).toBeNull();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
});

it.each([
  ['a missing response year', undefined, false],
  ['a denied refresh retaining the selected year', 'year-id', true],
] as const)('hides retained figures after %s and allows retry', (_, academicYearId, isError) => {
  const view = render(<DashboardPage />, reservationWrapper(['Library.Dashboard.View']));
  expect(screen.getByText('Clouds & Rain')).toBeVisible();
  query.mockReturnValue({
    currentData: mapLibraryDashboardOverviewDto({ ...payload, academicYearId }),
    isError,
    error: isError ? { status: 403 } : undefined,
    refetch: refresh,
  });
  view.rerender(<DashboardPage />);
  expect(screen.queryByText('Clouds & Rain')).toBeNull();
  expect(screen.queryByRole('table', { name: 'Daily circulation' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalledOnce();
  query.mockReturnValue({
    currentData: mapLibraryDashboardOverviewDto({ ...payload, academicYearId }),
    isFetching: true,
    isError: false,
    error: isError ? { status: 403 } : undefined,
  });
  view.rerender(<DashboardPage />);
  expect(screen.queryByText('Clouds & Rain')).toBeNull();
});

it('does not substitute zero circulation or a fabricated weekday when school dates are unavailable', () => {
  query.mockReturnValue({
    currentData: mapLibraryDashboardOverviewDto({ academicYearId: 'year-id' }),
  });
  render(<DashboardPage />, reservationWrapper(['Library.Dashboard.View']));
  expect(screen.getByText(/School date unavailable/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Show chart' })).toBeNull();
  expect(screen.getByText('No category data available.')).toBeVisible();
});

it('does not show a previous year while waiting for a different overview or after failure', () => {
  query.mockReturnValue({
    data: mapLibraryDashboardOverviewDto(payload),
    isError: true,
    refetch: refresh,
  });
  render(<DashboardPage />, reservationWrapper(['Library.Dashboard.View']));
  expect(screen.queryByText('Clouds & Rain')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalledOnce();
});
