import { it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { financePermissions } from 'src/constants/finance-menu';

import { OverdueAging, ActivityCards } from './FinanceRoleMetrics';
import {
  incomeViewPermission,
  expenseViewPermission,
} from '../FinanceAdminDashboard/finance-dashboard-routing';

const grant = (name: string) => ({ name, isGranted: true });
const activity = {
  confirmedFees: 18000,
  receiptCount: 1,
  days: [],
  paymentMethods: [],
  confirmedIncome: 10000,
  confirmedExpenses: 8004,
  netMovement: 1996,
  accountEntryCount: 2,
  collectionsUnavailable: null,
  paidRefunds: 0,
  yearWideAccounts: true,
};

it('limits totals and links to their source grants even if the response contains more fields', () => {
  render(
    <ActivityCards activity={activity} permissions={[grant(expenseViewPermission)]} accountsFirst />
  );
  expect(screen.getByRole('link', { name: /confirmed expenses/i })).toBeVisible();
  expect(screen.queryByText('Confirmed Fee Collections')).not.toBeInTheDocument();
  expect(screen.queryByText('Confirmed Accounts Income')).not.toBeInTheDocument();
  expect(screen.queryByText(/₹\s*1,996\.00/)).not.toBeInTheDocument();
  expect(screen.queryByText('Refunds Paid')).not.toBeInTheDocument();
});

it('shows net movement from both grants and treats zero paid refunds as known', () => {
  const permissions = [
    grant(expenseViewPermission),
    grant(incomeViewPermission),
    grant(financePermissions.fees.refundActions.view),
  ];
  render(
    <ActivityCards
      activity={{ ...activity, yearWideAccounts: false }}
      permissions={permissions}
      accountsFirst
    />
  );
  expect(screen.getByText(/₹\s*1,996\.00/)).toBeVisible();
  expect(screen.getByRole('link', { name: /refunds paid/i })).toHaveTextContent(/₹\s*0/);
  expect(screen.queryByRole('heading', { name: /accounts activity/i })).not.toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: /accounts activity.*within your academic access/i })
  ).toBeVisible();
});

it('shows a true zero for an empty aging bucket and separate copy for an unavailable breakdown', () => {
  const { rerender } = render(
    <OverdueAging
      buckets={[
        { minimumDaysOverdue: 1, maximumDaysOverdue: 30, outstanding: 0 },
        { minimumDaysOverdue: 91, maximumDaysOverdue: null, outstanding: 140.75 },
      ]}
    />
  );
  const aging = screen.getByRole('region', { name: 'Overdue fee aging' });
  expect(aging).toHaveTextContent(/1–30 days\s*₹\s*0\.00/);
  expect(aging).toHaveTextContent(/91\+ days\s*₹\s*140\.75/);

  rerender(<OverdueAging />);
  expect(aging).toHaveTextContent('Overdue aging is unavailable.');
  expect(aging).not.toHaveTextContent('₹');
});
