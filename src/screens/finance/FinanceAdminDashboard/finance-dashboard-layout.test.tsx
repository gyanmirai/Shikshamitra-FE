import type { ReactNode } from 'react';

import { it, vi, expect } from 'vitest';
import { financePermissions } from 'src/constants/finance-menu';
import { render, screen, within, fireEvent } from '@testing-library/react';
import FinanceDashboardLayout from 'src/screens/finance/components/FinanceDashboardLayout';

import ExposureAtlas from './Components/ExposureAtlas';
import { FinanceActivityMetrics } from './Components/MoneyTransitMap';
import { FinanceAttentionQueue } from './Components/FinanceActionRail';
import { FinancePeriodChecklist } from './Components/FinancePeriodChecklist';

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ toolbarFilters }: { toolbarFilters: ReactNode }) => <div>{toolbarFilters}</div>,
}));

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

it('keeps the Board and medium dropdown available with only one placement', () => {
  render(
    <ExposureAtlas
      classes={[
        {
          classId: 'kg',
          className: 'KG',
          boardId: 'cbse',
          mediumId: 'english',
          boardMedium: 'CBSE / English',
          outstanding: 1000,
          overdue: 500,
          studentsWithOverdueFees: 1,
          separateCharges: null,
        },
      ]}
      yearLabel="2026-2027"
      asOf="10 Dec 2026"
      permissions={[]}
    />
  );

  const dropdown = screen.getByRole('combobox', { name: /^board and medium/i });
  fireEvent.mouseDown(dropdown);
  fireEvent.click(screen.getByRole('option', { name: 'CBSE / English' }));
  expect(dropdown).toHaveTextContent('CBSE / English');
  fireEvent.click(screen.getByRole('button', { name: 'Reset scope' }));
  expect(dropdown).toHaveTextContent('All boards and mediums');
});

it('refreshes only the queries used by the workspace and keeps its controls mounted', () => {
  const active = { refetch: vi.fn(), isUninitialized: false, isFetching: false };
  const skipped = { refetch: vi.fn(), isUninitialized: true, isFetching: false };
  const { rerender } = render(
    <FinanceDashboardLayout queries={[active, skipped]}>
      <input aria-label="Selected scope" defaultValue="Class 8" />
    </FinanceDashboardLayout>
  );

  const selectedScope = screen.getByRole('textbox', { name: 'Selected scope' });
  fireEvent.change(selectedScope, { target: { value: 'Class 9' } });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(active.refetch).toHaveBeenCalledOnce();
  expect(skipped.refetch).not.toHaveBeenCalled();

  rerender(
    <FinanceDashboardLayout queries={[{ ...active, isFetching: true }, skipped]}>
      <input aria-label="Selected scope" defaultValue="Class 8" />
    </FinanceDashboardLayout>
  );
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
  expect(selectedScope).toHaveValue('Class 9');
});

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

it.each([0, 300])('renders the server-reported paid-refund total %s', (paidRefunds) => {
  render(
    <FinanceActivityMetrics
      activity={{ ...activity, paidRefunds }}
      permissions={[grant(financePermissions.fees.refundActions.view)]}
    />
  );
  expect(screen.getByRole('link', { name: /refunds paid/i })).toHaveTextContent(
    `₹ ${paidRefunds}.00`
  );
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

  const panel = screen.getByRole('region', { name: 'Needs Attention' });
  const scroll = within(panel).getByRole('region', { name: 'Needs attention list' });
  expect(scroll).toHaveAttribute('tabindex', '0');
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
  expect(scroll).toContainElement(assignmentLink);
  expect(assignmentLink).toHaveAttribute('href', '/finance/fee-structure-assign?status=unassigned');
  expect(within(assignmentLink).getByText('7')).toBeVisible();
});

it('filters period checklist rows by module and exact destination permissions', () => {
  const permissions = [
    grant(`${financePermissions.fees.collections}.View`),
    grant(`${financePermissions.fees.invoicesAndReceipts}.View`),
    grant(financePermissions.fees.refundActions.view),
    grant(financePermissions.fees.refundActions.approve),
  ];
  const work = [
    { kind: 'refundReview' as const, count: 2, amount: null },
    { kind: 'adjustmentReview' as const, count: 4, amount: null },
  ];
  const { rerender } = render(
    <FinancePeriodChecklist
      activity={activity}
      work={work}
      module="all"
      permissions={permissions}
      periodLabel="02 Dec 2026"
    />
  );
  expect(screen.getByRole('link', { name: /review confirmed receipts/i })).toBeVisible();
  expect(screen.getByRole('link', { name: /refunds awaiting your review/i })).toHaveAttribute(
    'href',
    '/finance/fee-refund?awaitingMyReview=true'
  );
  expect(screen.queryByText(/adjustments awaiting your review/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  rerender(
    <FinancePeriodChecklist
      activity={activity}
      work={work}
      module="receipts"
      permissions={permissions}
      periodLabel="02 Dec 2026"
    />
  );
  expect(screen.getByRole('link', { name: /review confirmed receipts/i })).toBeVisible();
  expect(screen.queryByText(/refunds awaiting your review/i)).not.toBeInTheDocument();
});
