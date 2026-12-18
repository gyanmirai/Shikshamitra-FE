import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import { RouteStopOrderFields } from './route-stops-drawer';

import type { PlanningStop } from './route-planning-model';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/transport/vehicle-management/route-planning-api', () => ({
  useGetRouteStopOptionsQuery: () => ({ currentData: [] }),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useAssignStopsToRouteMutation: () => [],
}));

function AssignStops({
  pricesEnabled = true,
  canEditPrices = true,
}: {
  pricesEnabled?: boolean;
  canEditPrices?: boolean;
}) {
  const [stops, setStops] = useState<PlanningStop[]>([
    { stopId: 'a', stopName: 'Library Gate', order: 1 },
    {
      stopId: 'b',
      stopName: 'School Circle',
      order: 2,
      ...(!canEditPrices && {
        stopFare: 825,
        sharedStopFare: true,
        stopFareEffectiveFrom: '2026-12-12',
      }),
    },
  ]);

  return (
    <LocalizationProvider>
      <RouteStopOrderFields
        academicMediumId="medium"
        selected={stops}
        onChange={setStops}
        onSharedFaresLoaded={setStops}
        pricing={
          pricesEnabled
            ? {
                start: '2026-12-01',
                end: '2027-03-31',
                today: '2026-12-12',
                feePeriod: 'Quarterly',
                canEdit: canEditPrices,
              }
            : undefined
        }
      />
    </LocalizationProvider>
  );
}

it('keeps the reorder handle keyboard accessible while editing a route stop fare', async () => {
  const user = userEvent.setup();
  render(<AssignStops />);

  const [first, second] = within(
    screen.getByRole('list', { name: 'Pickup stop order' })
  ).getAllByRole('listitem');
  const reorder = within(first).getByRole('button', { name: 'Reorder Library Gate' });
  reorder.focus();
  await user.keyboard('[Space]');
  expect(reorder).toHaveAttribute('aria-pressed', 'true');
  await user.keyboard('[Escape]');
  expect(reorder).not.toHaveAttribute('aria-pressed', 'true');

  const field = within(first).getByRole('textbox', { name: 'Quarterly fare (₹)' });
  await user.type(field, '0');

  expect(field).toHaveValue('₹ 0');
  expect(within(first).getByRole('group', { name: /effective from/i })).toBeVisible();
  expect(within(second).queryByRole('group', { name: /effective from/i })).toBeNull();
  expect(within(second).getByRole('textbox', { name: 'Quarterly fare (₹)' })).toHaveValue('');
});

it('keeps the stop list usable when a stop-based pricing model does not apply', () => {
  render(<AssignStops pricesEnabled={false} />);

  expect(screen.getByRole('button', { name: 'Reorder School Circle' })).toBeEnabled();
  expect(screen.queryByRole('textbox', { name: 'Quarterly fare (₹)' })).toBeNull();
});

it('shows the shared fare for users who can view prices and omits fare inputs', () => {
  render(<AssignStops canEditPrices={false} />);

  expect(screen.getByText('₹825')).toBeVisible();
  expect(screen.getByText(/Applies to every route using this stop/)).toBeVisible();
  expect(screen.queryByRole('textbox', { name: 'Quarterly fare (₹)' })).toBeNull();
});
