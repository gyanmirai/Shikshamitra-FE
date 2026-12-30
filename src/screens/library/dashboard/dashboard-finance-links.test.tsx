import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DashboardActions } from './dashboard-summary';
import { reservationWrapper } from '../BookList/Components/BookView/reservation-test-fixture';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('does not offer a Charges drilldown to a dashboard-only reader', () => {
  render(<DashboardActions />, reservationWrapper(['Library.Dashboard.View']));
  expect(screen.queryByRole('link')).toBeNull();
});

it('keeps the actual Charges destination available with only its own View', () => {
  render(
    <DashboardActions />,
    reservationWrapper(['Library.Dashboard.View', 'Library.Charges.View'])
  );
  expect(screen.getByRole('link', { name: 'Charges' })).toHaveAttribute(
    'href',
    '/library/charges-management'
  );
});

it('offers one link per visible workspace without promising an immediate action', () => {
  render(
    <DashboardActions />,
    reservationWrapper([
      'Library.AllBooks.Add',
      'Library.AllBooks.View',
      'Library.IssueReturn.View',
      'Library.IssueReturn.Issue',
      'Library.IssueReturn.Return',
    ])
  );
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Issue & Return' })).toHaveAttribute(
    'href',
    '/library/issued-books'
  );
  expect(screen.getByRole('link', { name: 'All Books' })).toHaveAttribute('href', '/library/book-list');
});

it('does not grant workspace access based on action permissions alone', () => {
  render(
    <DashboardActions />,
    reservationWrapper(['Library.AllBooks.Add', 'Library.IssueReturn.Return'])
  );
  expect(screen.queryByRole('link')).toBeNull();
});
