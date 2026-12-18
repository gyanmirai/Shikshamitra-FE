import { it, expect } from 'vitest';

import { getRouteMapWaypoints, getRouteMapSelections } from './route-map-preview-model';

import type { RouteEndpoints } from './route-endpoints-model';

const stops = [
  { stopId: 'third', stopName: 'Third', order: 3, latitude: 22, longitude: 73 },
  { stopId: 'first', stopName: 'First', order: 1, latitude: 20, longitude: 71 },
  { stopId: 'second', stopName: 'Second', order: 2, latitude: 21, longitude: 72 },
];

const routeEndpoints: RouteEndpoints = {
  pickupStart: {
    source: 'Stop',
    stopId: 'outside',
    label: 'Outside stop',
    latitude: 0,
    longitude: 70,
  },
  pickupEnd: { source: 'School' },
  dropStart: { source: 'School' },
  dropEnd: { source: 'Map', placeId: 'drop-end' },
};

const schoolGate = { latitude: 23, longitude: 74 };

it('keeps each selected trip’s own stop subset and stored order between the direction endpoints', () => {
  const selections = getRouteMapSelections('Both', [
    {
      id: 'early',
      name: 'Early bus',
      direction: 'Pickup',
      stops: [
        { stopId: 'first', order: 2 },
        { stopId: 'third', order: 1 },
      ],
    },
  ]);

  expect(selections.map(({ label }) => label)).toEqual(['Pickup', 'Drop']);
  expect(getRouteMapWaypoints(selections[0], { stops, routeEndpoints }, schoolGate)).toEqual([
    { label: 'Start (Outside stop)', location: { latitude: 0, longitude: 70 } },
    { label: '1. Third', location: { latitude: 22, longitude: 73 } },
    { label: '2. First', location: { latitude: 20, longitude: 71 } },
    { label: 'End (School bus gate)', location: schoolGate },
  ]);
});

it('uses the route stop order when multiple saved timings share one map direction', () => {
  const [selection] = getRouteMapSelections('Pickup', [
    { id: 'first', direction: 'Pickup', stops: [{ stopId: 'third', order: 1 }] },
    { id: 'second', direction: 'Pickup', stops: [{ stopId: 'second', order: 1 }] },
  ]);

  expect(selection.label).toBe('Pickup');
  expect(
    getRouteMapWaypoints(selection, { stops, routeEndpoints }, schoolGate).map(({ label }) => label)
  ).toEqual(['Start (Outside stop)', '1. First', '2. Second', '3. Third', 'End (School bus gate)']);
});

it('reverses the route’s ordered stops for Drop when no drop trip is saved', () => {
  const [selection] = getRouteMapSelections('Drop', []);
  const ordered = getRouteMapWaypoints(selection, { stops, routeEndpoints }, schoolGate);

  expect(ordered.map(({ label }) => label)).toEqual([
    'Start (School bus gate)',
    '1. Third',
    '2. Second',
    '3. First',
    'End (Google Maps location)',
  ]);
  expect(ordered.at(-1)?.location).toEqual({ placeId: 'drop-end' });
});

it('preserves legacy labels, flags unavailable stops, and accepts a saved stop place ID', () => {
  const [selection] = getRouteMapSelections('Pickup', []);
  const points = getRouteMapWaypoints(selection, {
    stops: [
      { stopId: 'missing', stopName: 'Missing pin', order: 1, latitude: 21 },
      { stopId: 'place-only', stopName: 'Place only', order: 2, googlePlaceId: 'saved-place' },
    ],
    startPoint: 'Legacy start',
    endPoint: 'Legacy end',
  });

  expect(points).toEqual([
    { label: 'Start (Legacy start)' },
    { label: '1. Missing pin' },
    { label: '2. Place only', location: { placeId: 'saved-place' } },
    { label: 'End (Legacy end)' },
  ]);
});

it('reads a known stop endpoint from route stops and recognizes when school coordinates are needed', () => {
  const [selection] = getRouteMapSelections('Pickup', []);
  const points = getRouteMapWaypoints(selection, {
    stops,
    routeEndpoints: {
      pickupStart: { source: 'Stop', stopId: 'first' },
      pickupEnd: { source: 'School' },
    },
  });

  expect(points[0]).toEqual({ label: 'Start (First)', location: { latitude: 20, longitude: 71 } });
  expect(points.at(-1)).toEqual({ label: 'End (School bus gate)', needsSchoolGate: true });
});
