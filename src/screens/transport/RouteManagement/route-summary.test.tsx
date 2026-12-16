import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';

import { RouteSummary } from './route-summary';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('shows the ordered stops and the route and schedule facts', () => {
  render(
    <RouteSummary
      details={{
        name: 'School Express',
        code: 'R-12',
        startPoint: 'City Hall',
        endPoint: 'School',
        description: 'Serves the city centre.',
      }}
      farePending
      stops={[
        { id: '2', name: 'Library' },
        { id: '1', name: 'City Hall' },
      ]}
      trips={[
        {
          id: '1',
          name: 'Morning Express',
          direction: 'Pickup',
          startTime: '07:00:00',
          endTime: '08:00:00',
          operatingDays: [5, 4, 3, 2, 1],
          vehicleName: 'Bus 12',
          vehicleNumber: 'GJ-12',
          seatCapacity: 32,
        },
      ]}
    />
  );

  expect(screen.getByRole('heading', { name: 'School Express' })).toBeVisible();
  expect(screen.getByText('R-12')).toBeVisible();
  expect(screen.getByText('Serves the city centre.')).toBeVisible();
  expect(screen.getByText('Fare pending')).toBeVisible();
  const stops = screen.getByRole('region', { name: 'Assigned Stops' });
  const stopRows = within(stops).getAllByRole('listitem');
  expect(stopRows[0]).toHaveTextContent('Library');
  expect(stopRows[1]).toHaveTextContent('City Hall');
  expect(screen.getByText('Morning Express')).toBeVisible();
  expect(screen.getByText('Pickup')).toBeVisible();
  expect(screen.getByText('07:00–08:00 · Mon–Fri')).toBeVisible();
  expect(screen.getByText('Bus 12 (GJ-12) · 32 seats')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
});

it('shows clear gaps in an incomplete route and opens the matching editor', async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<RouteSummary details={{}} stops={[]} trips={[]} onEdit={onEdit} />);

  expect(screen.getByText('Start point pending')).toBeVisible();
  expect(screen.getByText('End point pending')).toBeVisible();
  expect(screen.getByText('No stops assigned.')).toBeVisible();
  expect(screen.getByText('No schedules added.')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  await user.click(screen.getByRole('button', { name: 'Edit stops' }));
  await user.click(screen.getByRole('button', { name: 'Edit schedule' }));
  expect(onEdit.mock.calls).toEqual([['details'], ['stops'], ['schedules']]);
});

it('shows the actual endpoints for each direction in the review', () => {
  render(
    <RouteSummary
      details={{
        serviceDirection: 'Both',
        routeEndpoints: {
          pickupStart: { source: 'Stop', label: 'Circle' },
          pickupEnd: { source: 'School', label: 'School bus gate' },
          dropStart: { source: 'Stop', label: 'Main Gate' },
          dropEnd: { source: 'Stop', label: 'Library' },
        },
      }}
      stops={[]}
      trips={[]}
    />
  );

  const pickup = within(screen.getByRole('group', { name: 'Pickup endpoints' }));
  expect(pickup.getByText('Circle')).toBeVisible();
  expect(pickup.getByText('School bus gate')).toBeVisible();
  const drop = within(screen.getByRole('group', { name: 'Drop endpoints' }));
  expect(drop.getByText('Main Gate')).toBeVisible();
  expect(drop.getByText('Library')).toBeVisible();
});

it('keeps a migrated trip visible when only part of its schedule is known', () => {
  render(
    <RouteSummary
      details={{ name: 'Legacy route' }}
      stops={[]}
      trips={[
        {
          id: '1',
          name: 'Pickup',
          startTime: '2026-12-10T07:30:00+00:00',
          vehicleNumber: 'GJ-12',
          needsReview: true,
        },
        { id: '2', name: 'Afternoon drop', vehicleAssigned: true },
        { id: '3', name: 'Later drop' },
      ]}
    />
  );

  expect(screen.getByText('Needs review')).toBeVisible();
  expect(screen.getByText('Starts 07:30 · Days pending')).toBeVisible();
  expect(screen.getByText('GJ-12 · Capacity pending')).toBeVisible();
  expect(screen.getByText('Vehicle assigned · Capacity pending')).toBeVisible();
  expect(screen.getByText('Vehicle unassigned · Capacity pending')).toBeVisible();
});
