import { it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { financePermissions } from 'src/constants/finance-menu';

import { FinanceActivityMetrics } from './Components/MoneyTransitMap';
import { FinanceAttentionQueue } from './Components/FinanceActionRail';

const activity = {
  confirmedFees: 18000,
  receiptCount: 1,
  days: [{ date: '2026-12-02', amount: 18000 }],
  paymentMethods: [],
  confirmedIncome: 0,
  confirmedExpenses: 8004,
  netMovement: -8004,
  accountEntryCount: 1,
  collectionsUnavailable: null,
};

const grant = (name: string) => ({ name, isGranted: true });

it('links available activity to the exact view grants and preserves accounts net scope', () => {
  const permissions = [
    grant(`${financePermissions.fees.collections}.View`),
    grant(`${financePermissions.accounts.expense}.View`),
    grant(financePermissions.accounts.root),
    grant(financePermissions.fees.refundActions.view),
  ];
  render(<FinanceActivityMetrics activity={activity} permissions={permissions} />);

  expect(screen.queryByRole('heading', { name: 'Money In and Out' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /confirmed fee collections/i })).toHaveAttribute(
    'href',
    '/finance/fee-collection'
  );
  expect(screen.getByRole('link', { name: /confirmed expenses/i })).toHaveAttribute(
    'href',
    '/finance/expenseTracking'
  );
  expect(
    screen.queryByRole('link', { name: /^confirmed accounts income/i })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /accounts net movement/i })).toHaveAttribute(
    'href',
    '/finance/income-and-expense'
  );
  const paidRefunds = screen.getByRole('link', { name: /refunds paid/i });
  expect(paidRefunds).toHaveAttribute('href', '/finance/fee-refund?status=completed');
  expect(within(paidRefunds).getByText('—')).toBeVisible();
});

it('keeps approval links distinct from payment and ignores work without a destination grant', () => {
  render(
    <FinanceAttentionQueue
      permissions={[
        grant(financePermissions.fees.refundActions.view),
        grant(financePermissions.fees.refundActions.approve),
        grant(`${financePermissions.fees.structureAssign}.View`),
      ]}
      unassignedCount={7}
      work={[
        { kind: 'refundReview', count: 2, amount: null },
        { kind: 'refundPayment', count: 0, amount: 0 },
        { kind: 'adjustmentReview', count: 1, amount: null },
      ]}
    />
  );

  expect(screen.getByRole('region', { name: 'Needs Attention' })).toBeInTheDocument();
  expect(screen.queryByText('Open in', { exact: true })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /refunds awaiting your review/i })).toHaveAttribute(
    'href',
    '/finance/fee-refund?awaitingMyReview=true'
  );
  expect(screen.getByRole('link', { name: /refunds awaiting payment/i })).toHaveAttribute(
    'href',
    '/finance/fee-refund?status=approved'
  );
  expect(screen.queryByText('Adjustments awaiting your review')).not.toBeInTheDocument();
  const assignmentLink = screen.getByRole('link', { name: /students missing a fee structure/i });
  expect(assignmentLink).toHaveAttribute('href', '/finance/fee-structure-assign?status=unassigned');
  expect(within(assignmentLink).getByText('7')).toBeVisible();
});
