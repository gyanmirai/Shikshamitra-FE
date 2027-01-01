import { it, expect, describe } from 'vitest';

import {
  withTripVehicle,
  buildTripPayload,
  createTripValues,
  getPlanningError,
  routeDetailsSchema,
  scheduledTripSchema,
  formatTripVehicleLabel,
} from './route-planning-model';

const stops = [
  { stopId: '1', stopName: 'School gate', order: 1 },
  { stopId: '2', stopName: 'Citylight Circle', order: 2 },
];

const trip = {
  id: 'trip-1',
  name: 'Junior Drop',
  direction: 'Drop' as const,
  operatingDays: [1, 2, 3, 4, 5],
  startTime: '12:00',
  endTime: '12:45',
  seatCapacity: 30,
  needsReview: false,
  stops: [{ stopId: '2', order: 1, arrivalTime: '12:15', departureTime: null }],
};

describe('transport route planning forms', () => {
  it('trims the shared route detail fields', async () => {
    await expect(
      routeDetailsSchema.validate({ routeName: ' Adajan ', routeCode: ' A1 ' })
    ).resolves.toEqual({ routeName: 'Adajan', routeCode: 'A1', description: '' });
  });

  it('explains a duplicate route code from a problem details response', () => {
    expect(
      getPlanningError(
        { status: 400, data: { title: 'Business rule violated', code: 'TR:Route:020001' } },
        'Unable to save the route.'
      )
    ).toBe('A route already uses this code. Enter a different route code.');
  });

  it('shows a specific API detail and uses the local fallback for a generic error', () => {
    const fallback = 'Unable to load the route.';
    expect(getPlanningError({ data: { detail: 'Select a valid time.' } }, fallback)).toBe(
      'Select a valid time.'
    );
    expect(getPlanningError({ data: { detail: 'Something went wrong' } }, fallback)).toBe(fallback);
  });

  it('submits only stops selected for the current trip in route order', () => {
    const values = createTripValues(stops, trip);
    expect(values.stops.map((stop) => stop.selected)).toEqual([false, true]);
    expect(buildTripPayload(values).stops).toEqual(trip.stops);
  });

  it('accepts a complete schedule without an assigned vehicle or crew', async () => {
    await expect(
      scheduledTripSchema.validate(createTripValues(stops, trip))
    ).resolves.toBeDefined();
  });

  it('accepts blank stop clocks and serializes each unset value as null', async () => {
    const values = createTripValues(stops, trip);
    values.stops[1].arrivalTime = '';
    await expect(scheduledTripSchema.validate(values)).resolves.toBeDefined();
    expect(buildTripPayload(values).stops).toEqual([
      { stopId: '2', order: 1, arrivalTime: null, departureTime: null },
    ]);
  });

  it('accepts departure-only stops and validates every clock in sequence', async () => {
    const values = createTripValues(stops, trip);
    values.stops[0] = { ...values.stops[0], selected: true, departureTime: '12:20' };
    values.stops[1].arrivalTime = '';
    await expect(scheduledTripSchema.validate(values)).resolves.toBeDefined();
    values.stops[1].departureTime = '12:10';
    await expect(scheduledTripSchema.validate(values)).rejects.toMatchObject({
      path: 'stops[1].departureTime',
    });
    values.stops[1].departureTime = '13:00';
    await expect(scheduledTripSchema.validate(values)).rejects.toMatchObject({
      path: 'stops[1].departureTime',
    });
  });

  it('preserves a saved lower capacity and fills seats only when selecting a different vehicle', () => {
    const saved = createTripValues(stops, { ...trip, vehicleId: 'bus-12', seatCapacity: 24 });
    const vehicles = [
      { value: 'bus-12', label: 'Bus 12', seatingCapacity: 32 },
      { value: 'bus-18', label: 'Bus 18', seatingCapacity: 40 },
    ];
    expect(withTripVehicle(saved, 'bus-12', vehicles)).toBe(saved);
    expect(withTripVehicle(saved, 'bus-18', vehicles)).toMatchObject({
      vehicleId: 'bus-18',
      seatCapacity: '40',
    });
    expect(withTripVehicle(saved, '', vehicles)).toMatchObject({
      vehicleId: '',
      seatCapacity: '24',
    });
  });

  it('deduplicates a vehicle registration that is also its name without removing distinct identifiers', () => {
    expect(formatTripVehicleLabel({ value: 'bus-1', label: 'BUS01 - BUS01' })).toBe('BUS01');
    expect(formatTripVehicleLabel({ value: 'bus-1', label: 'BUS01 - BUS01', code: 'BUS01' })).toBe(
      'BUS01'
    );
    expect(
      formatTripVehicleLabel({
        value: 'bus-2',
        label: 'BUS02 - bus02',
        code: 'BUS02',
        name: 'bus02',
      })
    ).toBe('BUS02');
    expect(
      formatTripVehicleLabel({
        value: 'bus-3',
        label: 'GJ 01 - Bus 3',
        code: 'GJ 01',
        name: 'Bus 3',
      })
    ).toBe('GJ 01 - Bus 3');
    expect(formatTripVehicleLabel({ value: 'bus-4', label: 'GJ 04' })).toBe('GJ 04');
  });

  it('rejects a stop departure earlier than arrival', async () => {
    const values = createTripValues(stops, trip);
    values.stops[1].departureTime = '12:05';
    await expect(scheduledTripSchema.validate(values)).rejects.toMatchObject({
      path: 'stops[1].departureTime',
    });
  });

  it('rejects a trip with no operating days or selected stops', async () => {
    const values = createTripValues(stops, trip);
    values.operatingDays = [];
    values.stops.forEach((stop) => {
      stop.selected = false;
    });
    await expect(scheduledTripSchema.validate(values, { abortEarly: false })).rejects.toMatchObject(
      {
        errors: expect.arrayContaining(['Select at least one day.', 'Select at least one stop.']),
      }
    );
  });
});
