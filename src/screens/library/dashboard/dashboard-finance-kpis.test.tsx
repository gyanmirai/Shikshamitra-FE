import { it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { mapLibraryDashboardOverviewDto } from 'src/redux/library/library-adapters';

import { DashboardMetrics } from './dashboard-summary';
import { dashboardFinancePayload } from './dashboard-finance-data.fixture';
import { reservationWrapper } from '../BookList/Components/BookView/reservation-test-fixture';

it('shows an admin Finance review count instead of treating local Pending principal as outstanding', () => {
  render(
    <DashboardMetrics overview={mapLibraryDashboardOverviewDto(dashboardFinancePayload)} />,
    reservationWrapper(['Library.Dashboard.View'])
  );
  expect(screen.getByRole('group', { name: 'Needs Finance Review' })).toHaveTextContent('2');
  expect(
    screen.getByRole('group', { name: 'Needs Finance Review' }).querySelector('svg,canvas')
  ).toBeNull();
  expect(screen.queryByRole('group', { name: 'Pending Charges' })).toBeNull();
});

it('shows a principal verified-source count without a local-status collection percentage', () => {
  render(
    <DashboardMetrics
      principal
      overview={mapLibraryDashboardOverviewDto(dashboardFinancePayload)}
    />,
    reservationWrapper(['Library.Dashboard.View'])
  );
  expect(screen.getByRole('group', { name: 'Verified Finance Sources' })).toHaveTextContent('3');
  expect(
    screen.getByRole('group', { name: 'Verified Finance Sources' }).querySelector('svg,canvas')
  ).toBeNull();
  expect(screen.queryByRole('group', { name: 'Fine Collection Rate' })).toBeNull();
});
