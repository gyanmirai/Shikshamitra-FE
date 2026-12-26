import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { useUndecidedLeave } from './use-undecided-leave';

const query = vi.hoisted(() => vi.fn());
vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  usePayrollUndecidedLeaveQuery: query,
}));

const request = (employeeId: string, startDate = '2026-08-03', endDate = startDate) => ({
  employeeId,
  employeeName: `Staff ${employeeId}`,
  startDate,
  endDate,
});

function Probe({ employeeIds, id = 'run-1' }: { employeeIds?: string[]; id?: string }) {
  const { checking, notice } = useUndecidedLeave({ source: 'previews', id, employeeIds });
  return (
    <>
      <output>{String(checking)}</output>
      {notice}
    </>
  );
}

beforeEach(() => query.mockReset());

it('names only the selected staff and the leave dates', () => {
  query.mockReturnValue({ currentData: [request('A', '2026-08-03', '2026-08-04'), request('B')] });
  render(<Probe employeeIds={['A']} />);
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('1 leave request is still undecided: Staff A');
  expect(alert).toHaveTextContent(/03 Aug 2026 to 04 Aug 2026/);
  expect(alert).toHaveTextContent('Decide it first.');
  expect(alert).not.toHaveTextContent('Staff B');
});

it('shortens a long list', () => {
  query.mockReturnValue({ currentData: ['A', 'B', 'C', 'D', 'E'].map((id) => request(id)) });
  render(<Probe />);
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('5 leave requests are still undecided');
  expect(alert).toHaveTextContent('and 2 more. Decide them first.');
  expect(alert).not.toHaveTextContent('Staff D');
});

it('waits for the check, stays quiet when nothing is pending and reports a failed check', () => {
  query.mockReturnValue({ isFetching: true });
  const { rerender } = render(<Probe />);
  expect(screen.getByRole('status')).toHaveTextContent('true');
  query.mockReturnValue({ currentData: [], isFetching: false });
  rerender(<Probe />);
  expect(screen.getByRole('status')).toHaveTextContent('false');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  query.mockReturnValue({ isError: true, isFetching: false });
  rerender(<Probe />);
  expect(screen.getByRole('alert')).toHaveTextContent('Undecided leave could not be checked');
});
