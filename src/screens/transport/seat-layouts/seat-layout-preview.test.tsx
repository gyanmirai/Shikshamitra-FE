import type { SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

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
});
