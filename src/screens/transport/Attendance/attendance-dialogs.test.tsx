import type { AttendanceRider, AttendanceDetail } from 'src/redux/transport/attendance-api';

import { it, vi, expect, describe } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';

import { AttendanceCompletionDialog } from './attendance-dialogs';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const rider: AttendanceRider = {
  memberId: 'student-1',
  name: 'Student One',
  className: null,
  divisionName: null,
  boardingStopId: 'board-stop',
  dropStopId: 'drop-stop',
  boardedAt: '2026-12-18T07:05:00+05:30',
  droppedAt: '2026-12-18T08:00:00+05:30',
  didNotRideReason: null,
  lastMarkedAt: null,
};

const detail: AttendanceDetail = {
  trip: {
    scheduledTripId: 'trip-1',
    routeName: 'Route 1',
    tripName: 'Morning Pickup',
    direction: 'Pickup',
    vehicle: 'Bus 1',
    startTime: '07:00',
    endTime: '08:00',
    status: 'InProgress',
  },
  version: 'version-1',
  stops: [],
  riders: [rider],
};

describe('Transport attendance completion', () => {
  it('requires the bus check before completing fully recorded attendance', () => {
    const onComplete = vi.fn();
    renderWithProviders(
      <AttendanceCompletionDialog
        detail={detail}
        busy={false}
        onClose={vi.fn()}
        onComplete={onComplete}
      />
    );

    const submit = screen.getByRole('button', { name: 'Complete trip' });
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox', { name: /everyone has left the bus/ }));
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it.each([{ boardedAt: null, droppedAt: null }, { droppedAt: null }])(
    'blocks completion while attendance needs resolution',
    (change) => {
      const onComplete = vi.fn();
      renderWithProviders(
        <AttendanceCompletionDialog
          detail={{ ...detail, riders: [{ ...rider, ...change }] }}
          busy={false}
          onClose={vi.fn()}
          onComplete={onComplete}
        />
      );

      expect(screen.getByText('Resolve pending attendance')).toBeVisible();
      expect(screen.getByRole('checkbox', { name: /everyone has left the bus/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Complete trip' })).toBeDisabled();
      expect(onComplete).not.toHaveBeenCalled();
    }
  );

  it('blocks duplicate completion while saving', () => {
    const onClose = vi.fn();
    const onComplete = vi.fn();
    const props = { detail, onClose, onComplete };
    const { rerender } = renderWithProviders(
      <AttendanceCompletionDialog {...props} busy={false} />
    );

    fireEvent.click(screen.getByRole('checkbox', { name: /everyone has left the bus/ }));
    rerender(<AttendanceCompletionDialog {...props} busy />);
    expect(screen.getByRole('button', { name: 'Complete trip' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  it('allows completing recorded attendance even if a legacy flag is returned', () => {
    const onComplete = vi.fn();
    const legacyRider = { ...rider, flagReason: 'Previous review' };
    renderWithProviders(
      <AttendanceCompletionDialog
        detail={{ ...detail, riders: [legacyRider] }}
        busy={false}
        onClose={vi.fn()}
        onComplete={onComplete}
      />
    );
    expect(screen.queryByText('Resolve pending attendance')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /everyone has left the bus/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete trip' }));
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
