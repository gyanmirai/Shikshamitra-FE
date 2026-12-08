import { expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { feeHeadUsage, FinanceLifecycleImpact } from './FinanceLifecycleImpact';

it('keeps the next step visible and associates each count with its fee head', () => {
  render(
    <FinanceLifecycleImpact
      blocker="Reassign these fee heads before deleting the category."
      usages={[
        {
          label: 'School and Tuition Fees',
          details: feeHeadUsage({
            feeStructureCount: 1,
            paymentTermCount: 0,
            assignmentCount: 9,
            studentCount: 9,
            isBlocked: true,
          }),
        },
        { label: 'Transport Fees', details: [{ label: 'Fee structures', count: 2 }] },
      ]}
    />
  );

  expect(screen.getByRole('note')).toHaveTextContent(
    'Reassign these fee heads before deleting the category.'
  );
  const usage = screen.getByRole('list', { name: 'Used in' });
  const [tuition, transport] = within(usage).getAllByRole('listitem');
  expect(within(tuition).getByText('School and Tuition Fees')).toBeVisible();
  expect(within(tuition).getByText('Fee assignments').nextElementSibling).toHaveTextContent('9');
  expect(within(tuition).queryByText('Payment terms')).toBeNull();
  expect(within(transport).getByText('Fee structures').nextElementSibling).toHaveTextContent('2');
});

it('keeps blocking references with the required step and omits unused counts', () => {
  render(
    <FinanceLifecycleImpact
      blocker="Reassign the active references."
      blockingUsages={['Active refund policies']}
      usages={[
        'Posted transactions',
        { label: 'Bank accounts', count: 2 },
        { label: 'Refunds', count: 0 },
      ]}
    />
  );

  const usage = within(screen.getByRole('list', { name: 'Used in' }));
  expect(within(screen.getByRole('note')).getByText('Active refund policies')).toBeVisible();
  expect(usage.queryByText('Active refund policies')).toBeNull();
  expect(usage.getByText('Posted transactions')).toBeVisible();
  expect(usage.getByText('Bank accounts').nextElementSibling).toHaveTextContent('2');
  expect(usage.queryByText('Refunds')).toBeNull();
});
