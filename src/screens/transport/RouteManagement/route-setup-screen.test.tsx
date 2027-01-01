import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { screen, within } from '@testing-library/react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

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
  getPlan: vi.fn(),
  getRoute: vi.fn(),
  driverOptions: vi.fn(),
  vehicleOptions: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('src/redux/transport/vehicle-management/route-management-api')
  >()),
  useGetRouteByIdQuery: () => ({ currentData: mocked.getRoute() ?? mocked.route }),
}));
vi.mock('src/redux/transport/vehicle-management/route-planning-api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('src/redux/transport/vehicle-management/route-planning-api')
  >()),
  useGetRoutePlanQuery: () => ({ currentData: mocked.getPlan() ?? mocked.plan }),
  useGetRouteStopOptionsQuery: () => ({ currentData: [] }),
  usePublishRouteMutation: () => [mocked.publish],
}));
vi.mock('./route-endpoint-fields', () => ({ RouteEndpointFields: () => null }));
vi.mock('./route-timing-fields', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./route-timing-fields')>()),
  useTripVehicleOptions: () => mocked.vehicleOptions(),
  useTripDriverOptions: () => mocked.driverOptions(),
}));
vi.mock('./use-route-setup-save', () => ({
  useRouteSetupSave: () => ({ routeId: 'route-1', persistStep: mocked.persist }),
}));
vi.mock('./route-map-preview', () => ({ RouteMapPreview: () => <div>Route Map Preview</div> }));

beforeEach(() => {
  mocked.getPlan.mockReset();
  mocked.getRoute.mockReset();
  mocked.persist.mockReset();
  mocked.publish.mockReset();
  mocked.driverOptions.mockReset();
  mocked.driverOptions.mockReturnValue({ options: [], canView: false });
  mocked.vehicleOptions.mockReset();
  mocked.vehicleOptions.mockReturnValue({ options: [], canView: false });
});

function openRouteSetup(onPublished = vi.fn()) {
  return renderWithTransportYear(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <RouteSetupScreen
          academicYearId="year-1"
          existingId="route-1"
          canAddStop={false}
          onClose={vi.fn()}
          onDraftCreated={vi.fn()}
          onPublished={onPublished}
        />
      </LocalizationProvider>
    </ThemeProvider>
  );
}

it('opens a published route on Route Details and finishes after reviewing the existing schedule', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  renderWithTransportYear(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <RouteSetupScreen
          academicYearId="year-1"
          existingId="route-1"
          canAddStop={false}
          onClose={onClose}
          onDraftCreated={vi.fn()}
          onPublished={vi.fn()}
        />
      </LocalizationProvider>
    </ThemeProvider>
  );

  const drawer = await screen.findByRole('dialog', { name: 'Edit Route' });
  expect(within(drawer).getByRole('textbox', { name: /route name/i })).toHaveValue(
    'School Express'
  );
  const next = () => within(drawer).getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  expect(within(drawer).getByText('Pickup Timings')).toBeVisible();
  expect(within(drawer).queryByText('Scheduled Trips')).not.toBeInTheDocument();
  await user.click(next());
  expect(within(drawer).getByText('7:00 AM–8:00 AM')).toBeVisible();
  await user.click(within(drawer).getByRole('button', { name: 'Done' }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(mocked.publish).not.toHaveBeenCalled();
  expect(mocked.persist).not.toHaveBeenCalled();
});

it('stages a request stop in Assign Stops and only saves it when the user continues', async () => {
  const user = userEvent.setup();
  renderWithTransportYear(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <RouteSetupScreen
          academicYearId="year-1"
          existingId="route-1"
          attachmentStop={{
            id: 'stop-2',
            stopName: 'Market Gate',
            stopFare: 1200,
            stopFareEffectiveFrom: '2026-12-12',
          }}
          pricing={{
            feePeriod: 'Monthly',
            start: '2026-04-01',
            today: '2026-12-12',
            end: '2027-03-31',
          }}
          canAddStop={false}
          onClose={vi.fn()}
          onDraftCreated={vi.fn()}
          onPublished={vi.fn()}
        />
      </LocalizationProvider>
    </ThemeProvider>
  );
  const drawer = await screen.findByRole('dialog', { name: 'Edit Route' });
  expect(within(drawer).getByText('Market Gate')).toBeVisible();
  expect(within(drawer).getByText('₹1,200')).toBeVisible();
  expect(within(drawer).getByText(/Applies to every route using this stop/)).toBeVisible();
  expect(within(drawer).getAllByRole('textbox', { name: /Monthly fare/i })).toHaveLength(1);
  expect(mocked.persist).not.toHaveBeenCalled();
  await user.click(within(drawer).getByRole('button', { name: 'Save & Next' }));
  expect(mocked.persist).toHaveBeenCalledWith(
    1,
    expect.objectContaining({
      stops: [
        expect.objectContaining({ stopId: 'stop-1', order: 1 }),
        expect.objectContaining({
          stopId: 'stop-2',
          order: 2,
          stopFare: 1200,
          sharedStopFare: true,
        }),
      ],
    })
  );
  expect(within(drawer).getByText('Pickup Timings')).toBeVisible();
});

it('saves only the changed direction from the timing step', async () => {
  const user = userEvent.setup();
  openRouteSetup();

  const drawer = within(await screen.findByRole('dialog', { name: 'Edit Route' }));
  const next = () => drawer.getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  const tuesday = drawer.getByRole('button', { name: 'Tuesday' });
  expect(tuesday).toHaveTextContent(/^T$/);
  expect(tuesday).toHaveAttribute('aria-pressed', 'false');
  expect(drawer.getByRole('button', { name: 'Monday' })).toHaveAttribute('aria-pressed', 'true');
  expect(drawer.getByRole('button', { name: 'Monday' })).toHaveTextContent(/^M$/);
  expect(drawer.getByRole('button', { name: 'Wednesday' })).toHaveTextContent(/^W$/);
  expect(drawer.getByRole('button', { name: 'Thursday' })).toHaveTextContent(/^T$/);
  expect(drawer.getByRole('button', { name: 'Friday' })).toHaveTextContent(/^F$/);
  expect(drawer.getByRole('button', { name: 'Saturday' })).toHaveTextContent(/^S$/);
  expect(drawer.getByRole('button', { name: 'Sunday' })).toHaveTextContent(/^S$/);
  await user.click(tuesday);
  await user.click(next());

  expect(mocked.persist).toHaveBeenCalledExactlyOnceWith(
    2,
    expect.objectContaining({ pickup: expect.objectContaining({ operatingDays: [1, 2] }) }),
    ['Pickup']
  );
  expect(drawer.getByRole('button', { name: 'Done' })).toBeVisible();
  expect(mocked.publish).not.toHaveBeenCalled();
});

it(
  'displays compact vehicle options and opens the timetable using its accessible icon action',
  { timeout: 15000 },
  async () => {
    const user = userEvent.setup();
    const options = [
      { value: 'bus-1', label: 'BUS01 - BUS01', name: 'BUS01', code: 'BUS01', seatingCapacity: 26 },
      {
        value: 'bus-2',
        label: 'GJ01 AB 1234 - School Bus',
        name: 'School Bus',
        code: 'GJ01 AB 1234',
        seatingCapacity: 32,
      },
    ];
    mocked.vehicleOptions.mockReturnValue({ options, currentData: options, canView: true });
    openRouteSetup();

    const drawer = within(await screen.findByRole('dialog', { name: 'Edit Route' }));
    const next = () => drawer.getByRole('button', { name: 'Save & Next' });
    await user.click(next());
    await user.click(next());
    await user.click(drawer.getByRole('combobox', { name: 'Vehicle' }));
    expect(await screen.findByRole('option', { name: 'GJ01 AB 1234 - School Bus' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'BUS01 - BUS01' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'BUS01' }));
    expect(drawer.getByRole('textbox', { name: /seat capacity/i })).toHaveValue('26');
    expect(drawer.queryByText('Selected vehicle has 26 seats.')).not.toBeInTheDocument();
    expect(drawer.getByText('1 stop selected')).toBeVisible();
    const timetable = drawer.getByRole('button', { name: 'Stop timetable' });
    expect(timetable).toHaveTextContent(/^Stop timetable$/);
    await user.click(timetable);
    const timetableDialog = within(await screen.findByRole('dialog', { name: 'Stop Timetable' }));
    expect(timetableDialog.getByText('Library')).toBeVisible();
    await user.click(timetableDialog.getByRole('button', { name: 'Apply' }));
    await user.click(next());
    expect(mocked.persist).toHaveBeenCalledExactlyOnceWith(
      2,
      expect.objectContaining({
        pickup: expect.objectContaining({ vehicleId: 'bus-1', seatCapacity: '26' }),
      }),
      ['Pickup']
    );
  }
);

it('assigns the selected transport driver to the published pickup timing', async () => {
  const user = userEvent.setup();
  const options = [{ id: 'driver-1', value: 'driver-1', label: 'School Driver' }];
  mocked.driverOptions.mockReturnValue({ options, currentData: options, canView: true });
  openRouteSetup();

  const drawer = within(await screen.findByRole('dialog', { name: 'Edit Route' }));
  const next = () => drawer.getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  await user.click(drawer.getByRole('combobox', { name: 'Driver' }));
  await user.click(await screen.findByRole('option', { name: 'School Driver' }));
  await user.click(next());

  expect(mocked.persist).toHaveBeenCalledExactlyOnceWith(
    2,
    expect.objectContaining({ pickup: expect.objectContaining({ driverStaffId: 'driver-1' }) }),
    ['Pickup']
  );
});

it('leaves multiple saved timings for the same direction read-only', async () => {
  const user = userEvent.setup();
  mocked.getPlan.mockReturnValue({
    ...mocked.plan,
    scheduledTrips: [
      ...mocked.plan.scheduledTrips,
      { ...mocked.plan.scheduledTrips[0], id: 'trip-2' },
    ],
  });
  openRouteSetup();

  const drawer = within(await screen.findByRole('dialog', { name: 'Edit Route' }));
  const next = () => drawer.getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  expect(drawer.getByText(/Multiple timings are saved for this direction/)).toBeVisible();
  expect(drawer.queryByRole('button', { name: 'Stop timetable' })).not.toBeInTheDocument();
  await user.click(next());
  expect(mocked.persist).not.toHaveBeenCalled();
});

it('publishes a complete draft from the final review using the existing endpoint', async () => {
  const user = userEvent.setup();
  const onPublished = vi.fn();
  mocked.getPlan.mockReturnValue({
    ...mocked.plan,
    publicationStatus: 'Draft',
    scheduledTrips: [{ ...mocked.plan.scheduledTrips[0], publishedAt: null }],
  });
  mocked.publish.mockReturnValue({ unwrap: async () => ({}) });
  openRouteSetup(onPublished);

  const drawer = within(await screen.findByRole('dialog', { name: 'Resume Route Setup' }));
  await user.click(drawer.getByRole('button', { name: 'Publish' }));
  const confirmation = within(await screen.findByRole('dialog', { name: 'Publish route?' }));
  await user.click(confirmation.getByRole('button', { name: 'Publish' }));

  expect(mocked.publish).toHaveBeenCalledExactlyOnceWith({
    routeId: 'route-1',
    academicYearId: 'year-1',
  });
  expect(onPublished).toHaveBeenCalledWith('route-1');
});

it('blocks Publish when a required direction is incomplete and links back to timings', async () => {
  const user = userEvent.setup();
  mocked.getRoute.mockReturnValue({
    ...mocked.route,
    serviceDirection: 'Both',
    routeEndpoints: {
      ...mocked.route.routeEndpoints,
      dropStart: { source: 'School', label: 'School bus gate' },
      dropEnd: { source: 'Stop', stopId: 'stop-1', label: 'Library' },
    },
  });
  const pickup = { ...mocked.plan.scheduledTrips[0], publishedAt: null };
  mocked.getPlan.mockReturnValue({
    ...mocked.plan,
    scheduledTrips: [
      pickup,
      { ...pickup, id: 'trip-2', direction: 'Drop', startTime: null, endTime: null },
    ],
  });
  openRouteSetup();

  const drawer = within(await screen.findByRole('dialog', { name: 'Edit Route' }));
  const next = () => drawer.getByRole('button', { name: 'Save & Next' });
  await user.click(next());
  await user.click(next());
  await user.click(next());

  expect(drawer.getByText('Complete and save drop timings before publishing.')).toBeVisible();
  expect(drawer.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await user.click(drawer.getByRole('button', { name: 'Edit timings' }));
  expect(drawer.getByText('Drop Timings')).toBeVisible();
  expect(mocked.publish).not.toHaveBeenCalled();
});
