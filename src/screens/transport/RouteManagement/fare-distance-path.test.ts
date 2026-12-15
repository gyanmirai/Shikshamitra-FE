import { it, expect, describe } from 'vitest';

import { buildFareDistancePath, readFareDistanceRoute } from './fare-distance-path';

const school: [number, number] = [21.19, 72.83];
const stops = [
  { stopId: 'a', latitude: 21.16, longitude: 72.8 },
  { stopId: 'b', latitude: 21.17, longitude: 72.81 },
  { stopId: 'c', latitude: 21.18, longitude: 72.82 },
];
const tripStops = [
  { stopId: 'c', order: 3 },
  { stopId: 'a', order: 1 },
  { stopId: 'b', order: 2 },
];

describe('fare distance along a scheduled route', () => {
  it('follows the selected pickup stop and the remaining trip stops to school', () => {
    expect(buildFareDistancePath('Pickup', 'b', school, tripStops, stops)).toEqual([
      [21.17, 72.81],
      [21.18, 72.82],
      school,
    ]);
  });

  it('follows the drop trip from school through the selected stop', () => {
    expect(buildFareDistancePath('Drop', 'b', school, tripStops, stops)).toEqual([
      school,
      [21.16, 72.8],
      [21.17, 72.81],
    ]);
  });

  it('requires the selected stop and coordinates for every waypoint on that journey', () => {
    expect(buildFareDistancePath('Pickup', 'missing', school, tripStops, stops)).toBeNull();
    expect(buildFareDistancePath('Pickup', 'b', school, tripStops, stops.slice(0, 2))).toBeNull();
  });

  it('reads a routed distance in kilometres and converts GeoJSON longitude/latitude ordering', () => {
    expect(
      readFareDistanceRoute({
        routes: [
          {
            distance: 9245,
            geometry: {
              coordinates: [
                [72.83, 21.19],
                [72.81, 21.17],
              ],
            },
          },
        ],
      })
    ).toEqual({
      distanceKm: 9.25,
      geometry: [school, [21.17, 72.81]],
    });
    expect(readFareDistanceRoute({ routes: [] })).toBeNull();
  });
});
