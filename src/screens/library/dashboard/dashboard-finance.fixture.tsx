import { render } from '@testing-library/react';
import { mapLibraryDashboardOverviewDto } from 'src/redux/library/library-adapters';

import { DashboardContent } from '.';
import { dashboardFinancePayload } from './dashboard-finance-data.fixture';
import { reservationWrapper } from '../BookList/Components/BookView/reservation-test-fixture';

export function renderFinancialPanel(
  role: 'admin' | 'principal',
  payload: Record<string, unknown> = dashboardFinancePayload
) {
  return render(
    <DashboardContent
      principal={role === 'principal'}
      overview={mapLibraryDashboardOverviewDto(payload)}
    />,
    reservationWrapper(['Library.Dashboard.View'])
  );
}
