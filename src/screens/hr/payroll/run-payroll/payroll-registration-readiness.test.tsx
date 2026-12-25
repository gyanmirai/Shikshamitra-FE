import { it, vi, expect, describe } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

import { PayrollRegistrationReadiness } from './payroll-registration-readiness';

const captured = vi.hoisted(() => ({ table: {} as any, query: {} as any, exportQuery: {} as any }));
vi.mock('src/redux/hr/statutory-profile-api', () => ({
  useGetPayrollRegistrationReadinessQuery: (query: any) => {
    captured.query = query;
    return { currentData: { items: [], totalCount: 50 }, isFetching: false, refetch: vi.fn() };
  },
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({
  useHrTableExport: (_: string, query: any) => {
    captured.exportQuery = query;
    return vi.fn();
  },
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    captured.table = props;
    return null;
  },
}));

describe('payroll readiness server search', () => {
  it('resets the page and captures the same search for complete export', () => {
    render(<PayrollRegistrationReadiness month="2026-10" />);
    fireEvent.click(screen.getByRole('button', { name: 'View registrations' }));
    act(() => captured.table.onServerPagination(4, 10));
    expect(captured.query.page).toBe(4);
    act(() => captured.table.onServerSearch('Synthetic'));
    expect(captured.query).toEqual({
      month: '2026-10',
      page: 1,
      pageSize: 10,
      search: 'Synthetic',
    });
    expect(captured.exportQuery).toEqual({ month: '2026-10', search: 'Synthetic' });
    expect(captured.table.searchTerm).toBe('Synthetic');
  });
  it.each([
    [{ applyPf: true, pensionMember: null }, 'Needs answer'],
    [{ applyPf: true }, 'Needs answer'],
    [{ applyPf: true, pensionMember: true }, 'Yes'],
    [{ applyPf: true, pensionMember: false }, 'No'],
    [{ applyPf: false }, 'Not applicable'],
    [{ applyPf: true, pfHandledExternally: true }, 'Not applicable'],
  ])('lists the pension answer for %o as %s', (row, label) => {
    render(<PayrollRegistrationReadiness month="2026-12" />);
    fireEvent.click(screen.getByRole('button', { name: 'View registrations' }));
    const column = captured.table.columns.find((entry: any) => entry.id === 'pensionMember');
    expect(column.enumOptions.map((option: any) => option.value)).toContain(label);
    render(column.render(null, row));
    expect(screen.getByText(label)).toBeInTheDocument();
  });
  it('resets pagination when the owning payroll month changes', () => {
    const view = render(<PayrollRegistrationReadiness month="2026-10" />);
    fireEvent.click(screen.getByRole('button', { name: 'View registrations' }));
    act(() => captured.table.onServerPagination(4, 10));
    view.rerender(<PayrollRegistrationReadiness month="2026-11" />);
    expect(captured.query).toMatchObject({ month: '2026-11', page: 1 });
    expect(captured.exportQuery.month).toBe('2026-11');
  });
});

vi.mock('src/redux/hr/hrOperationalTableApi', () => ({
  useHrOperationalTableQuery: () => ({
    currentData: undefined,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
