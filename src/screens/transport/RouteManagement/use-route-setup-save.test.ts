import { it, vi, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useRouteSetupSave } from './use-route-setup-save';
import { buildRouteSetupValues } from './route-setup-model';

const requests = vi.hoisted(() => ({
  getRoutes: vi.fn(),
  getPlan: vi.fn(),
  createDraft: vi.fn(),
  updateDraft: vi.fn(),
  assignStops: vi.fn(),
  saveTrip: vi.fn(),
  removeTrip: vi.fn(),
}));

vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useLazyGetRoutesQuery: () => [requests.getRoutes],
  useAssignStopsToRouteMutation: () => [requests.assignStops],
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

it('recovers a draft from a scoped exact match when its create response times out', async () => {
  const stop = { stopId: 'stop-1', stopName: 'Circle', order: 1 };
  const values = buildRouteSetupValues({ ...details, stopData: [stop] });
  values.direction = 'Both';
  requests.createDraft.mockReturnValue({
    unwrap: () =>
      Promise.reject(Object.assign(new Error('Request timed out'), { status: 'TIMEOUT_ERROR' })),
  });
  requests.getRoutes.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        data: [
          { ...details, id: 'draft-id', publicationStatus: 'Draft', serviceDirection: 'Both' },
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
    body: { ...details, serviceDirection: 'Both' },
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
