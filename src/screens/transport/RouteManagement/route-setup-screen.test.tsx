import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';

import { RouteSetupScreen } from './route-setup-screen';

const mocked = vi.hoisted(() => ({
  route: {
    routeName: 'School Express',
    routeCode: 'SE-101',
    serviceDirection: 'Pickup',
    routeEndpoints: {
      pickupStart: { source: 'Stop', stopId: 'stop-1', label: 'Library' },
      pickupEnd: { source: 'School', label: 'School bus gate' },
    },
    stopData: [{ stopId: 'stop-1', stopName: 'Library', order: 1 }],
  },
  plan: {
    publicationStatus: 'Published',
    canPublish: true,
    scheduledTrips: [
      {
        id: 'trip-1',
        name: 'Morning',
        direction: 'Pickup',
        operatingDays: [1],
        startTime: '07:00',
        endTime: '08:00',
        seatCapacity: 24,
        needsReview: false,
        publishedAt: '2026-01-01',
        stops: [{ stopId: 'stop-1', order: 1, arrivalTime: null, departureTime: null }],
      },
    ],
  },
  publish: vi.fn(),
  persist: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('src/redux/transport/vehicle-management/route-management-api')
  >()),
  useGetRouteByIdQuery: () => ({ currentData: mocked.route }),
}));
vi.mock('src/redux/transport/vehicle-management/route-planning-api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('src/redux/transport/vehicle-management/route-planning-api')
  >()),
  useGetRoutePlanQuery: () => ({ currentData: mocked.plan }),
  useGetRouteStopOptionsQuery: () => ({ currentData: [] }),
  usePublishRouteMutation: () => [mocked.publish],
}));
vi.mock('./route-endpoint-fields', () => ({ RouteEndpointFields: () => null }));
vi.mock('./scheduled-trip-drawer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./scheduled-trip-drawer')>()),
  useTripVehicleOptions: () => ({ options: [] }),
  ScheduledTripDrawer: () => null,
}));
vi.mock('./use-route-setup-save', () => ({
  useRouteSetupSave: () => ({ routeId: 'route-1', persistStep: mocked.persist }),
}));
vi.mock('./route-map-preview', () => ({ RouteMapPreview: () => <div>Route Map Preview</div> }));

it('opens a published route on Route Details and finishes after reviewing the existing schedule', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <RouteSetupScreen
        academicMediumId="medium-1"
        existingId="route-1"
        canAddStop={false}
        onClose={onClose}
        onDraftCreated={vi.fn()}
        onPublished={vi.fn()}
      />
    </ThemeProvider>
  );

  const drawer = await screen.findByRole('dialog', { name: 'Edit Route' });
  expect(within(drawer).getByRole('textbox', { name: /route name/i })).toHaveValue(
    'School Express'
  );
  const next = () => within(drawer).getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  expect(within(drawer).getByText('Morning')).toBeVisible();
  await user.click(next());
  await user.click(within(drawer).getByRole('button', { name: 'Done' }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(mocked.publish).not.toHaveBeenCalled();
  expect(mocked.persist).not.toHaveBeenCalled();
});
