export type FareCoordinates = [latitude: number, longitude: number];

type LocatedStop = { stopId: string; latitude?: number | null; longitude?: number | null };
type OrderedStop = { stopId: string; order: number };

export function toFareCoordinates(latitude: unknown, longitude: unknown): FareCoordinates | null {
  return typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
    ? [latitude, longitude]
    : null;
}

export function buildFareDistancePath(
  service: 'Pickup' | 'Drop',
  stopId: string,
  school: FareCoordinates,
  tripStops: OrderedStop[],
  routeStops: LocatedStop[]
): FareCoordinates[] | null {
  const ordered = [...tripStops].sort((left, right) => left.order - right.order);
  const index = ordered.findIndex((stop) => stop.stopId === stopId);
  if (index < 0) return null;

  const locations = new Map(routeStops.map((stop) => [stop.stopId, stop]));
  const path = service === 'Pickup' ? ordered.slice(index) : ordered.slice(0, index + 1);
  const waypoints = path.map(({ stopId: waypointId }) => {
    const stop = locations.get(waypointId);
    return toFareCoordinates(stop?.latitude, stop?.longitude);
  });
  if (waypoints.some((waypoint) => waypoint === null)) return null;

  const points = waypoints.filter((waypoint) => waypoint !== null);
  return service === 'Pickup' ? [...points, school] : [school, ...points];
}

type RoutingResult = { routes?: { distance?: number; geometry?: { coordinates?: unknown[][] } }[] };

export function readFareDistanceRoute(result: RoutingResult) {
  const route = result.routes?.[0];
  const distance = route?.distance;
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) return null;

  const geometry = (route?.geometry?.coordinates ?? [])
    .map(([longitude, latitude]) => toFareCoordinates(latitude, longitude))
    .filter((point) => point !== null);
  if (geometry.length < 2) return null;

  return { distanceKm: Math.round(distance / 10) / 100, geometry };
}
