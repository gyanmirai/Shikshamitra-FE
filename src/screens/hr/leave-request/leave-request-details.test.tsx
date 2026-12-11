import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import { LeaveRequestForm } from './leave-calender';

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) => select({ globalState: {} }),
}));

vi.mock('src/components/calender', () => ({ default: () => null }));

vi.mock('src/redux/hr/leaveApi', () => ({
  useGetLeaveRequestByIdQuery: vi.fn(),
  useGetMyLeaveRequestByIdQuery: vi.fn(),
  useLazyGetLeaveCalendarQuery: vi.fn(),
}));

vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ byId: new Map() }),
}));

describe('Leave request details', () => {
  it.each([
    [403, 'You do not have access to this leave request.'],
    [404, 'This leave request is no longer available.'],
  ])('shows a scoped message for status %s without offering Retry', (status, message) => {
    render(
      <LeaveRequestForm
        editData={{ id: 'current-request', description: 'Summary reason' }}
        hrDetailHook={() => ({
          currentData: { description: 'Cached request details' },
          error: { status },
        })}
        selfDetailHook={() => ({})}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.queryByText('Summary reason')).not.toBeInTheDocument();
    expect(screen.queryByText('Cached request details')).not.toBeInTheDocument();
  });

  it('shows loading for the current request instead of the previous request data', () => {
    render(
      <LeaveRequestForm
        editData={{ id: 'current-request', description: 'Summary reason' }}
        hrDetailHook={() => ({
          data: { description: 'Previous request details' },
          isFetching: true,
          isLoading: false,
        })}
        selfDetailHook={() => ({})}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading leave request details');
    expect(screen.queryByText('Previous request details')).not.toBeInTheDocument();
  });
});
