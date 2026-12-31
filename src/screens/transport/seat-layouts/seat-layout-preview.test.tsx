import type { SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, fireEvent } from '@testing-library/react';

import SeatLayoutPreview from './seat-layout-preview';
import { defaultSeatLayout, initialSeatLayoutForCapacity } from './seat-layout-model';

function renderPreview(definition: SeatLayoutDefinition, onSeatClick = vi.fn()) {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <SeatLayoutPreview definition={definition} onSeatClick={onSeatClick} embedded />
    </ThemeProvider>
  );
  return onSeatClick;
}

describe('bus seat layout preview', () => {
  it('preserves the configured seats and full rear row inside a bus with a separate front cabin', () => {
    const onSeatClick = renderPreview(initialSeatLayoutForCapacity(33));
    const bus = within(screen.getByRole('group', { name: 'Bus seating layout' }));
    const cabin = within(bus.getByRole('group', { name: 'Front cabin' }));
    expect(cabin.getByRole('img', { name: 'Driver' })).toBeInTheDocument();
    expect(cabin.getByRole('img', { name: 'Door' })).toBeInTheDocument();
    expect(cabin.queryByRole('button')).not.toBeInTheDocument();
    expect(bus.getAllByRole('button', { name: /Student seat$/ })).toHaveLength(33);
    expect(bus.getAllByLabelText('Aisle')).toHaveLength(7);
    const rearSeat = bus.getByRole('button', { name: 'Seat 8E, Student seat' });
    expect(rearSeat).toHaveStyle({ minWidth: '32px', minHeight: '28px' });
    fireEvent.click(rearSeat);
    expect(onSeatClick).toHaveBeenCalledWith(8, 5);
  });

  it('renders asymmetric layouts without adding any artificial seats', () => {
    renderPreview({ ...defaultSeatLayout, rows: 3, leftSeats: 0, rightSeats: 3 });
    const bus = within(screen.getByRole('group', { name: 'Bus seating layout' }));
    expect(bus.getAllByRole('button', { name: /Student seat$/ })).toHaveLength(9);
    expect(bus.getByRole('button', { name: 'Seat 3C, Student seat' })).toBeEnabled();
  });

  it('retains the last valid layout while dimensions are edited and updates only the settled geometry', () => {
    vi.useFakeTimers();
    try {
      const onSeatClick = vi.fn();
      const theme = createTheme(defaultSettings);
      const preview = (definition: SeatLayoutDefinition) => (
        <ThemeProvider theme={theme}>
          <SeatLayoutPreview
            definition={definition}
            onSeatClick={onSeatClick}
            registeredCapacity={24}
            stabilizeWhileEditing
            embedded
          />
        </ThemeProvider>
      );
      const { rerender, unmount } = render(preview(defaultSeatLayout));
      const bus = screen.getByRole('group', { name: 'Bus seating layout' });
      const viewport = bus.closest('[data-simplebar]');
      expect(viewport).toHaveStyle({ height: '384px' });
      expect(within(bus).getAllByRole('button')).toHaveLength(24);
      expect(screen.getByText('Capacity matched')).toBeVisible();

      rerender(preview({ ...defaultSeatLayout, rows: NaN }));
      expect(screen.getByRole('group', { name: 'Bus seating layout' })).toBe(bus);
      expect(within(bus).getByRole('button', { name: 'Seat 1A, Student seat' })).toBeDisabled();
      expect(screen.getByText(/Enter valid seating dimensions/)).toBeVisible();
      expect(screen.getByText('Preview paused')).toBeVisible();
      expect(screen.queryByText('Capacity matched')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('status', { name: /Updating layout preview/ })
      ).not.toBeInTheDocument();

      rerender(preview({ ...defaultSeatLayout, rows: 1 }));
      expect(screen.getByRole('status', { name: /Updating layout preview/ })).toBeVisible();
      expect(screen.getByText('Updating preview')).toBeVisible();
      expect(screen.queryByText('Capacity matched')).not.toBeInTheDocument();
      expect(within(bus).getAllByRole('button')).toHaveLength(24);
      act(() => vi.advanceTimersByTime(100));
      rerender(preview({ ...defaultSeatLayout, rows: 10 }));
      act(() => vi.advanceTimersByTime(100));
      expect(within(bus).getAllByRole('button')).toHaveLength(24);

      act(() => vi.advanceTimersByTime(200));
      expect(
        screen.queryByRole('status', { name: /Updating layout preview/ })
      ).not.toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Bus seating layout' })).toBe(bus);
      expect(within(bus).getAllByRole('button')).toHaveLength(40);
      expect(viewport).toHaveStyle({ height: '384px' });
      expect(screen.getByText('Capacity mismatch')).toBeVisible();
      fireEvent.click(within(bus).getByRole('button', { name: 'Seat 10D, Student seat' }));
      expect(onSeatClick).toHaveBeenCalledWith(10, 4);
      unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
