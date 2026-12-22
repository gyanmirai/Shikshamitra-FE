import type { SeatingTiming, SeatingStudent } from 'src/redux/transport/seating-api';

import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import WorkspaceSeatPanel from './workspace-seat-panel';
import SeatSelectionPanel from './seat-selection-panel';
import { defaultSeatLayout } from '../seat-layouts/seat-layout-model';

const makeTiming = (direction: 'Pickup' | 'Drop'): SeatingTiming => ({
  tripId: direction,
  direction,
  name: direction,
  startTime: null,
  vehicleId: 'bus',
  vehicleName: 'Bus 01',
  studentCapacity: 8,
  layout: {
    id: 'layout',
    templateId: 'template',
    templateName: 'Bus',
    vehicleTypeId: 'type',
    version: 1,
    definition: { ...defaultSeatLayout, rows: 2 },
  },
  setupIssue: null,
  occupied: [
    { row: 1, position: 1, allocationId: `${direction}-a`, assignmentId: 'a' },
    { row: 1, position: 2, allocationId: `${direction}-b`, assignmentId: 'b' },
  ],
  approvedStudentCount: 2,
  stopIds: ['stop'],
});

const student = (assignmentId: string, name: string): SeatingStudent => ({
  assignmentId,
  studentId: assignmentId,
  name,
  className: 'Class 5',
  divisionName: 'A',
  pickupStop: 'Stop A',
  dropStop: 'Stop A',
  eligibleTripIds: ['Pickup', 'Drop'],
});

function renderPanel(options: Partial<React.ComponentProps<typeof WorkspaceSeatPanel>> = {}) {
  const pickup = makeTiming('Pickup');
  const props: React.ComponentProps<typeof WorkspaceSeatPanel> = {
    primary: pickup,
    timings: [pickup, makeTiming('Drop')],
    students: [student('a', 'Aarav'), student('b', 'Dhruv')],
    student: student('a', 'Aarav'),
    scope: 'Both',
    linked: true,
    drafts: [],
    writable: true,
    swapOnly: false,
    onScopeChange: vi.fn(),
    onLinkedChange: vi.fn(),
    onSeatClick: vi.fn(),
    onSwapModeChange: vi.fn(),
    ...options,
  };
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <WorkspaceSeatPanel {...props} />
    </ThemeProvider>
  );
  return props;
}

describe('seating workspace interactions', () => {
  it('links or independently assigns both directions for a route transfer', () => {
    const pickup = makeTiming('Pickup');
    const drop = makeTiming('Drop');
    drop.occupied.push({ row: 2, position: 2, allocationId: 'drop-only', assignmentId: 'c' });
    const onChange = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <SeatSelectionPanel
          timings={[pickup, drop]}
          primary={pickup}
          assignmentId={null}
          selections={[]}
          onChange={onChange}
          showLinkedControl
        />
      </ThemeProvider>
    );
    const linked = screen.getByRole('checkbox', { name: 'Use the same seat for pickup and drop' });
    expect(linked).toBeChecked();
    expect(screen.getByRole('button', { name: 'Seat 2B, Assigned' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Seat 2A, Available' }));
    expect(onChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ tripId: 'Pickup', row: 2, position: 1 }),
      expect.objectContaining({ tripId: 'Drop', row: 2, position: 1 }),
    ]);
    fireEvent.click(linked);
    expect(linked).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Seat 2B, Available' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Seat 2A, Available' }));
    expect(onChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ tripId: 'Pickup', row: 2, position: 1 }),
    ]);
  });
  it('offers independent direction choices and identifies the current and new seats', () => {
    const props = renderPanel({
      drafts: [
        {
          tripId: 'Pickup',
          layoutId: 'layout',
          row: 2,
          position: 1,
          expectedAllocationId: 'Pickup-a',
        },
      ],
    });
    expect(screen.getByRole('button', { name: 'Seat 1A, Current' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Seat 2A, Selected' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    expect(props.onScopeChange).toHaveBeenCalledWith('Drop');
    fireEvent.click(screen.getByLabelText('Use same seat for both'));
    expect(props.onLinkedChange).toHaveBeenCalledWith(false);
  });

  it('supports selecting an empty seat before selecting a student', () => {
    const props = renderPanel({ student: undefined, timings: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Seat 2A, Available' }));
    expect(props.onSeatClick).toHaveBeenCalledWith(props.primary, { row: 2, position: 1 });
  });

  it('only offers occupied targets in explicit swap mode', () => {
    const props = renderPanel({ swapOnly: true });
    expect(screen.getByRole('button', { name: 'Seat 2A, Available' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Seat 1B, Assigned' }));
    expect(props.onSeatClick).toHaveBeenCalledWith(props.primary, { row: 1, position: 2 });
    expect(
      screen.getByText('Choose another student’s assigned seat to review the exchange.')
    ).toBeVisible();
  });
});
