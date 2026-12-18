import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { RouteMapPreview } from './route-map-preview';

const { loadMap, schoolGate, auth } = vi.hoisted(() => ({
  loadMap: vi.fn(),
  schoolGate: vi.fn(),
  auth: {
    permissions: [] as { name: string; isGranted: boolean }[],
    sessionContext: { tenantId: 'school-tenant' },
  },
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth, confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/redux/transport/vehicle-management/route-planning-api', () => ({
  useGetRouteSchoolGateQuery: schoolGate,
}));
vi.mock('../StopManagement/AddStopComponents/google-stop-maps', () => ({
  googleStopMapsConfigured: true,
  loadGoogleDrivingRouteMap: loadMap,
  onGoogleStopMapsAuthorizationFailure: () => () => {},
}));

it('opens the route map on demand using route-scoped school data for a View-only user', async () => {
  const dispose = vi.fn();
  const mount = vi.fn().mockReturnValue({ dispose });
  loadMap.mockReset().mockResolvedValue(mount);
  schoolGate.mockReset().mockReturnValue({});
  render(
    <RouteMapPreview
      academicMediumId="medium"
      stops={[{ stopId: 'stop', stopName: 'Lake Road', order: 1, latitude: 21, longitude: 72 }]}
      trips={[]}
      routeEndpoints={{
        pickupStart: { source: 'Map', placeId: 'start' },
        pickupEnd: { source: 'School', latitude: 22, longitude: 73 },
      }}
    />
  );

  expect(loadMap).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Show map' }));

  await waitFor(() => expect(mount).toHaveBeenCalled());
  expect(loadMap).toHaveBeenCalledOnce();
  expect(loadMap.mock.calls[0][0]).toEqual([
    { label: 'Start (Google Maps location)', location: { placeId: 'start' } },
    { label: '1. Lake Road', location: { latitude: 21, longitude: 72 } },
    { label: 'End (School bus gate)', location: { latitude: 22, longitude: 73 } },
  ]);
  expect(schoolGate.mock.calls.every(([scope]) => typeof scope === 'symbol')).toBe(true);

  const canvas = screen.getByRole('region', { name: 'Driving route map' });
  const fullScreen = screen.getByRole('button', { name: 'Full screen' });
  fullScreen.focus();
  fireEvent.click(fullScreen);
  const dialog = await screen.findByRole('dialog', { name: 'Route Map' });
  expect(dialog).toContainElement(canvas);
  expect(mount).toHaveBeenCalledOnce();
  expect(dispose).not.toHaveBeenCalled();

  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(canvas).toBeInTheDocument();
  expect(fullScreen).toHaveFocus();
  expect(loadMap).toHaveBeenCalledOnce();

  fireEvent.click(screen.getByRole('button', { name: 'Hide map' }));
  expect(dispose).toHaveBeenCalledOnce();
});

it('shows the missing location instead of sending an incomplete route to Google', () => {
  loadMap.mockReset();
  schoolGate.mockReset().mockReturnValue({});
  render(
    <RouteMapPreview
      academicMediumId="medium"
      stops={[{ stopId: 'stop', stopName: 'Lake Road', order: 1 }]}
      trips={[]}
      routeEndpoints={{
        pickupStart: { source: 'Map', placeId: 'start' },
        pickupEnd: { source: 'School', latitude: 22, longitude: 73 },
      }}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: 'Show map' }));
  expect(screen.getByText('1. Lake Road')).toBeInTheDocument();
  expect(loadMap).not.toHaveBeenCalled();
});

it('requests the scoped gate after Show map when the user has the route edit permission', async () => {
  auth.permissions = [{ name: 'Transport.RouteManagement.Add', isGranted: true }];
  const mount = vi.fn().mockReturnValue({ dispose: vi.fn() });
  loadMap.mockReset().mockResolvedValue(mount);
  schoolGate.mockReset().mockReturnValue({ currentData: { latitude: 22, longitude: 73 } });
  try {
    render(
      <RouteMapPreview
        academicMediumId="medium"
        stops={[]}
        trips={[]}
        routeEndpoints={{
          pickupStart: { source: 'Map', placeId: 'start' },
          pickupEnd: { source: 'School' },
        }}
      />
    );

    expect(schoolGate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show map' }));

    expect(schoolGate).toHaveBeenCalledWith({
      academicMediumId: 'medium',
      tenantId: 'school-tenant',
    });
    await waitFor(() => expect(mount).toHaveBeenCalled());
  } finally {
    auth.permissions = [];
  }
});
