import { it, vi, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useRouteSetupSave } from './use-route-setup-save';
import { buildRouteSetupValues } from './route-setup-model';

import type { ScheduledTrip } from './route-planning-model';

const requests = vi.hoisted(() => ({
  getRoutes: vi.fn(),
  getPlan: vi.fn(),
  createDraft: vi.fn(),
  updateDraft: vi.fn(),
  updateLegacy: vi.fn(),
  assignStops: vi.fn(),
  saveTrip: vi.fn(),
  removeTrip: vi.fn(),
}));

vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useLazyGetRoutesQuery: () => [requests.getRoutes],
  useAssignStopsToRouteMutation: () => [requests.assignStops],
  useUpdateRouteMutation: () => [requests.updateLegacy],
}));

vi.mock('src/redux/transport/vehicle-management/route-planning-api', () => ({
  useLazyGetRoutePlanQuery: () => [requests.getPlan],
  useCreateRouteDraftMutation: () => [requests.createDraft],
  useUpdateRouteDraftMutation: () => [requests.updateDraft],
  useSaveScheduledTripMutation: () => [requests.saveTrip],
  useRemoveScheduledDraftTripMutation: () => [requests.removeTrip],
}));

beforeEach(() => vi.resetAllMocks());

const details = {
  routeName: 'Adajan',
  routeCode: 'TR-1',
  startPoint: 'Circle',
  endPoint: 'School',
  description: '',
};

const savedEndpoints = {
  pickupStart: { source: 'Stop', stopId: 'stop-1', label: 'Circle' },
  pickupEnd: { source: 'School', label: 'School bus gate' },
  dropStart: { source: 'Map', placeId: 'place-2', label: 'Google Maps location' },
  dropEnd: { source: 'Stop', stopId: 'stop-1', label: 'Circle' },
} as const;

it('edits saved route details without rewriting or deleting existing trip schedules', async () => {
  requests.updateDraft.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'active-route' }) });
  const route = { ...details, serviceDirection: 'Both' as const, routeEndpoints: savedEndpoints };
  const values = { ...buildRouteSetupValues(route), routeName: 'Adajan updated' };
  const { result } = renderHook(() =>
    useRouteSetupSave('medium-1', 'active-route', undefined, { route, mode: 'edit' })
  );

  await expect(result.current.persistStep(0, values)).resolves.toBe('active-route');
  await result.current.persistStep(2, values);
  expect(requests.updateDraft).toHaveBeenCalledExactlyOnceWith({
    routeId: 'active-route',
    academicMediumId: 'medium-1',
    body: { routeName: 'Adajan updated', routeCode: details.routeCode, description: '' },
  });
  expect(requests.saveTrip).not.toHaveBeenCalled();
  expect(requests.removeTrip).not.toHaveBeenCalled();
});

it('preserves legacy timings and route settings when a legacy editor updates the name', async () => {
  requests.updateLegacy.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'legacy-route' }) });
  const pickupSchedule = {
    startTime: '2026-01-01T07:00:00+00:00',
    endTime: '2026-01-01T08:00:00+00:00',
  };
  const route = {
    ...details,
    routeType: 'pickup',
    distance: 13,
    duration: '25 min',
    pickupSchedule,
  };
  const values = { ...buildRouteSetupValues(route), routeName: 'Legacy updated' };
  const { result } = renderHook(() =>
    useRouteSetupSave('medium-1', 'legacy-route', undefined, { route, mode: 'legacy-edit' })
  );

  await result.current.persistStep(0, values);
  expect(requests.updateLegacy).toHaveBeenCalledExactlyOnceWith({
    routeId: 'legacy-route',
    academicMediumId: 'medium-1',
    body: { ...route, routeName: 'Legacy updated' },
  });
  expect(requests.updateDraft).not.toHaveBeenCalled();
});

it('updates an existing timing without replacing its identity, assignments or the other direction', async () => {
  const pickup: ScheduledTrip = {
    id: 'pickup-trip',
    name: 'Morning Express',
    direction: 'Pickup',
    operatingDays: [1, 2],
    startTime: '07:00',
    endTime: '08:00',
    seatCapacity: 30,
    vehicleId: 'bus-1',
    driverStaffId: 'driver-1',
    attendantStaffId: 'staff-1',
    concurrencyStamp: 'stamp-1',
    publishedAt: '2026-01-01',
    needsReview: false,
    stops: [{ stopId: 'stop-1', order: 1, arrivalTime: '07:15', departureTime: '07:17' }],
  };
  const drop = { ...pickup, id: 'drop-trip', direction: 'Drop' as const };
  const route = {
    ...details,
    serviceDirection: 'Both' as const,
    stopData: [{ stopId: 'stop-1', stopName: 'Circle', order: 1 }],
  };
  const values = buildRouteSetupValues(route, [pickup, drop]);
  values.pickup.startTime = '07:05';
  requests.saveTrip.mockReturnValue({ unwrap: async () => ({ ...pickup, startTime: '07:05' }) });
  const { result } = renderHook(() =>
    useRouteSetupSave(
      'medium-1',
      'active-route',
      {
        publicationStatus: 'Published',
        canPublish: true,
        farePending: false,
        scheduledTrips: [pickup, drop],
      },
      { route, mode: 'edit' }
    )
  );

  await result.current.persistStep(2, values, ['Pickup']);

  expect(requests.saveTrip).toHaveBeenCalledExactlyOnceWith({
    academicMediumId: 'medium-1',
    routeId: 'active-route',
    tripId: pickup.id,
    body: expect.objectContaining({
      name: pickup.name,
      startTime: '07:05',
      concurrencyStamp: pickup.concurrencyStamp,
      vehicleId: pickup.vehicleId,
      driverStaffId: pickup.driverStaffId,
      attendantStaffId: pickup.attendantStaffId,
      stops: pickup.stops,
    }),
  });
  expect(requests.removeTrip).not.toHaveBeenCalled();
});

it('recovers a draft from a scoped exact match when its create response times out', async () => {
  const stop = { stopId: 'stop-1', stopName: 'Circle', order: 1 };
  const values = buildRouteSetupValues({
    ...details,
    serviceDirection: 'Both',
    routeEndpoints: {
      ...savedEndpoints,
      dropStart: { ...savedEndpoints.dropStart, label: 'Bus Gate' },
    },
    stopData: [stop],
  });
  requests.createDraft.mockReturnValue({
    unwrap: () =>
      Promise.reject(Object.assign(new Error('Request timed out'), { status: 'TIMEOUT_ERROR' })),
  });
  requests.getRoutes.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        data: [
          {
            ...details,
            startPoint: 'School Circle',
            endPoint: 'School bus gate',
            id: 'draft-id',
            publicationStatus: 'Draft',
            serviceDirection: 'Both',
            routeEndpoints: savedEndpoints,
          },
        ],
        totalCount: 1,
      }),
  });
  requests.assignStops.mockReturnValue({ unwrap: () => Promise.resolve() });

  const { result } = renderHook(() => useRouteSetupSave('medium-1'));
  await act(async () => {
    await expect(result.current.persistStep(0, values)).resolves.toBe('draft-id');
    await result.current.persistStep(1, values);
  });

  expect(requests.createDraft).toHaveBeenCalledOnce();
  expect(requests.createDraft).toHaveBeenCalledWith({
    academicMediumId: 'medium-1',
    body: {
      routeName: details.routeName,
      routeCode: details.routeCode,
      description: details.description,
      serviceDirection: 'Both',
      routeEndpoints: {
        pickupStart: { source: 'Stop', stopId: 'stop-1' },
        pickupEnd: { source: 'School' },
        dropStart: { source: 'Map', placeId: 'place-2' },
        dropEnd: { source: 'Stop', stopId: 'stop-1' },
      },
    },
  });
  expect(requests.getRoutes).toHaveBeenCalledWith(
    expect.objectContaining({
      academicMediumId: 'medium-1',
      search: details.routeCode,
      publicationStatus: 'Draft',
    })
  );
  expect(requests.assignStops).toHaveBeenCalledWith(
    expect.objectContaining({ routeId: 'draft-id' })
  );
});

it('does not reattach a route with the same identity but a different drop start point', async () => {
  const values = buildRouteSetupValues({
    ...details,
    serviceDirection: 'Both',
    routeEndpoints: savedEndpoints,
  });
  requests.createDraft.mockReturnValue({
    unwrap: () =>
      Promise.reject(Object.assign(new Error('Request timed out'), { status: 'TIMEOUT_ERROR' })),
  });
  requests.getRoutes.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        data: [
          {
            ...details,
            id: 'draft-id',
            publicationStatus: 'Draft',
            serviceDirection: 'Both',
            routeEndpoints: { ...savedEndpoints, dropStart: { source: 'School' } },
          },
        ],
        totalCount: 1,
      }),
  });

  const { result } = renderHook(() => useRouteSetupSave('medium-1'));
  await expect(result.current.persistStep(0, values)).rejects.toThrow('could not be confirmed');
  expect(result.current.routeId).toBeUndefined();
});

it('retries a partially saved pair without creating the acknowledged pickup again', async () => {
  const values = buildRouteSetupValues({
    ...details,
    stopData: [{ stopId: 'stop-1', stopName: 'Circle', order: 1 }],
  });
  values.direction = 'Both';
  Object.assign(values.pickup, {
    operatingDays: [1],
    startTime: '07:00',
    endTime: '08:00',
    seatCapacity: '20',
  });
  values.pickup.stops[0].arrivalTime = '07:30';
  Object.assign(values.drop, {
    operatingDays: [1],
    startTime: '12:00',
    endTime: '13:00',
    seatCapacity: '20',
  });
  values.drop.stops[0].arrivalTime = '12:30';
  requests.saveTrip
    .mockImplementationOnce(({ body }) => ({
      unwrap: () => Promise.resolve({ ...body, id: 'pickup-id', needsReview: false }),
    }))
    .mockReturnValueOnce({
      unwrap: () => Promise.reject(Object.assign(new Error('Invalid schedule'), { status: 400 })),
    })
    .mockImplementationOnce(({ body }) => ({
      unwrap: () => Promise.resolve({ ...body, id: 'drop-id', needsReview: false }),
    }));

  const { result } = renderHook(() => useRouteSetupSave('medium-1', 'draft-id'));
  await expect(result.current.persistStep(2, values)).rejects.toMatchObject({ status: 400 });
  await result.current.persistStep(2, values);

  expect(requests.saveTrip.mock.calls.map(([input]) => input.body.direction)).toEqual([
    'Pickup',
    'Drop',
    'Drop',
  ]);
});
