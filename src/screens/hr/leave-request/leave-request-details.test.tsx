import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import { LeaveRequestForm } from './leave-calender';

import type { LeaveRequestItem } from './leave-request-row';

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) => select({ globalState: {} }),
}));

vi.mock('src/components/calender', () => ({ default: () => null }));

type DetailResult =
  | { currentData: { description: string }; error: { status: number } }
  | { data: { description: string }; isFetching: boolean; isLoading: boolean };

const hrDetails = vi.hoisted(() => vi.fn<() => DetailResult>());

const selectedRequest = {
  id: 'current-request',
  description: 'Summary reason',
} satisfies Pick<LeaveRequestItem, 'id' | 'description'>;

vi.mock('src/redux/hr/leaveApi', () => ({
  useGetLeaveRequestByIdQuery: hrDetails,
  useGetMyLeaveRequestByIdQuery: () => ({}),
  useLazyGetLeaveCalendarQuery: vi.fn(),
}));

vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ byId: new Map() }),
}));

describe('Leave request details', () => {
  it.each<[number, string]>([
    [403, 'You do not have access to this leave request.'],
    [404, 'This leave request is no longer available.'],
  ])('shows a scoped message for status %s without offering Retry', (status, message) => {
    hrDetails.mockReturnValue({
      currentData: { description: 'Cached request details' },
      error: { status },
    });
    render(<LeaveRequestForm editData={selectedRequest} />);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.queryByText('Summary reason')).not.toBeInTheDocument();
    expect(screen.queryByText('Cached request details')).not.toBeInTheDocument();
  });

  it('shows loading for the current request instead of the previous request data', () => {
    hrDetails.mockReturnValue({
      data: { description: 'Previous request details' },
      isFetching: true,
      isLoading: false,
    });
    render(<LeaveRequestForm editData={selectedRequest} />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading leave request details');
    expect(screen.queryByText('Previous request details')).not.toBeInTheDocument();
  });
});
