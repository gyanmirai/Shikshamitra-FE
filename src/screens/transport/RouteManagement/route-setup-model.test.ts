import { it, expect, describe } from 'vitest';

import {
  invalidStopFare,
  routeSetupSchema,
  routeStopPayload,
  remapSetupTripStops,
  applySavedStopFares,
  buildRouteSetupValues,
  buildSetupTripPayload,
} from './route-setup-model';

const stops = [
  { stopId: 'a', stopName: 'Adajan Circle', order: 1 },
  { stopId: 'b', stopName: 'Library Gate', order: 2 },
];

describe('create route setup', () => {
  it('preserves route order and distinguishes an omitted fare, zero and a pending edit', () => {
    const effectiveFrom = '2026-12-15';
    const selected = [
      { ...stops[1], stopFareDraft: { amount: '0', effectiveFrom } },
      { ...stops[0], stopFareDraft: { amount: '', effectiveFrom } },
      { stopId: 'c', stopName: 'School Gate', order: 3 },
    ];
    const payload = routeStopPayload(selected);
    expect(payload[0]).toMatchObject({
      stopId: 'b',
      order: 1,
      pricing: { amount: 0, effectiveFrom },
    });
    expect(payload[1]).toMatchObject({
      stopId: 'a',
      order: 2,
      pricing: { amount: null, effectiveFrom },
    });
    expect(payload[2]).not.toHaveProperty('pricing');
    expect(routeStopPayload(applySavedStopFares(selected))[0]).not.toHaveProperty('pricing');
  });

  it('requires a date after the last saved price when revising a stop fare', () => {
    const pricing = {
      feePeriod: 'Monthly',
      today: '2026-12-12',
      start: '2026-12-01',
      end: '2027-03-31',
    } as const;
    const stop = { ...stops[0], stopFareEffectiveFrom: '2026-12-15' };
    const draft = { ...stop, stopFareDraft: { amount: '500', effectiveFrom: '2026-12-15' } };
    expect(invalidStopFare([draft], pricing)).toBe(draft);
    expect(
      invalidStopFare(
        [{ ...draft, stopFareDraft: { ...draft.stopFareDraft, effectiveFrom: '2026-12-16' } }],
        pricing
      )
    ).toBeUndefined();
  });

  it('requires both endpoints and accepts an omitted description', async () => {
    const values = buildRouteSetupValues();
    await expect(
      routeSetupSchema(0).validate({
        ...values,
        routeName: 'Adajan',
        routeCode: 'TR-1',
        startPoint: ' ',
        endPoint: 'School',
      })
    ).rejects.toMatchObject({ path: 'startPoint' });
    await expect(
      routeSetupSchema(0).validate({
        ...values,
        routeName: 'Adajan',
        routeCode: 'TR-1',
        startPoint: 'Circle',
        endPoint: 'School',
        description: undefined,
      })
    ).resolves.toMatchObject({ description: '' });
  });

  it('defaults to pickup order in Pickup and reverse order in Drop', () => {
    const values = buildRouteSetupValues({ stopData: stops });
    expect(values.pickup.stops.map((stop) => stop.stopId)).toEqual(['a', 'b']);
    expect(values.drop.stops.map((stop) => stop.stopId)).toEqual(['b', 'a']);
  });

  it('resumes the saved service direction before any schedules exist', () => {
    const values = buildRouteSetupValues({ stopData: stops, serviceDirection: 'Both' });
    expect(values.direction).toBe('Both');
    expect(values.pickup.operatingDays).toEqual([1, 2, 3, 4, 5, 6]);
    expect(values.drop.operatingDays).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('preserves arrival times by stop ID when reordering or expanding the assignment', () => {
    const { pickup } = buildRouteSetupValues({ stopData: stops });
    pickup.stops[0].arrivalTime = '07:05';
    const updated = remapSetupTripStops(pickup, [
      { ...stops[1], order: 1 },
      { ...stops[0], order: 2 },
    ]);
    expect(updated.stops.map(({ stopId, arrivalTime }) => ({ stopId, arrivalTime }))).toEqual([
      { stopId: 'b', arrivalTime: '' },
      { stopId: 'a', arrivalTime: '07:05' },
    ]);
  });

  it('preserves the actual saved order of a resumed drop schedule', () => {
    const values = buildRouteSetupValues({ stopData: stops }, [
      {
        id: 'drop',
        name: 'Afternoon',
        direction: 'Drop',
        operatingDays: [1],
        startTime: '12:00',
        endTime: '13:00',
        seatCapacity: 30,
        needsReview: false,
        stops: [
          { stopId: 'a', order: 1, arrivalTime: '12:15', departureTime: null },
          { stopId: 'b', order: 2, arrivalTime: '12:35', departureTime: null },
        ],
      },
    ]);
    expect(buildSetupTripPayload(values.drop).stops.map((stop) => stop.stopId)).toEqual(['a', 'b']);
  });

  it('accepts a publish review when a selected trip has untimed stops', async () => {
    const values = buildRouteSetupValues({
      routeName: 'Morning Route',
      routeCode: 'MR',
      startPoint: 'Adajan',
      endPoint: 'School',
      stopData: stops,
    });
    Object.assign(values.pickup, {
      operatingDays: [1],
      startTime: '07:00',
      endTime: '08:00',
      seatCapacity: '25',
    });
    await expect(routeSetupSchema(3).validate(values)).resolves.toBeDefined();
  });

  it('requires actual days and rejects arrivals outside the trip window', async () => {
    const init = buildRouteSetupValues({ stopData: stops });
    const pickup = {
      ...init.pickup,
      name: 'Morning',
      operatingDays: [],
      startTime: '07:00',
      endTime: '08:00',
      seatCapacity: '25',
    };
    const values = { ...init, pickup };
    pickup.stops[0].arrivalTime = '06:55';
    pickup.stops[1].arrivalTime = '07:40';
    await expect(routeSetupSchema(2).validate(values, { abortEarly: false })).rejects.toMatchObject(
      {
        errors: expect.arrayContaining([
          'Select at least one day.',
          'Enter an arrival within the trip time.',
        ]),
      }
    );
  });
});
