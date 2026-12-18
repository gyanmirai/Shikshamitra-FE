import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';

import { RouteSummary } from './route-summary';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('shows the ordered stops and saved pickup timings in the route summary', () => {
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
          direction: 'Pickup',
          startTime: '07:00:00',
          endTime: '08:00:00',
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
  expect(screen.getByText('Pickup timing')).toBeVisible();
  expect(screen.getByText('7:00 AM–8:00 AM')).toBeVisible();
  expect(screen.queryByText('Pickup / Drop Schedules')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
});

it('shows clear gaps in an incomplete route and opens the matching editor', async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<RouteSummary details={{}} stops={[]} trips={[]} onEdit={onEdit} />);

  expect(screen.getByText('Start point pending')).toBeVisible();
  expect(screen.getByText('End point pending')).toBeVisible();
  expect(screen.getByText('No stops assigned.')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  await user.click(screen.getByRole('button', { name: 'Edit stops' }));
  await user.click(screen.getByRole('button', { name: 'Edit timings' }));
  expect(onEdit.mock.calls).toEqual([['details'], ['stops'], ['timings']]);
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

it('shows partial legacy timing and flags multiple saved timings without selecting one', () => {
  render(
    <RouteSummary
      details={{
        name: 'Legacy route',
        pickupSchedule: { startTime: '2026-12-10T07:30:00+00:00', endTime: null },
      }}
      stops={[]}
      trips={[
        { direction: 'Drop', startTime: '13:00', endTime: '14:00' },
        { direction: 'Drop', startTime: '15:00', endTime: '16:00' },
      ]}
    />
  );

  expect(screen.getByText('Starts 7:30 AM')).toBeVisible();
  expect(screen.getByText('Multiple timings saved · Review required')).toBeVisible();
  expect(screen.queryByText('1:00 PM–2:00 PM')).not.toBeInTheDocument();
});
