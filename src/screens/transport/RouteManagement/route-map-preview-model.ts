import {
  routeEndpointPairs,
  schoolEndpointLabel,
  restoreRouteEndpoints,
} from './route-endpoints-model';

import type { RouteEndpoint, RouteEndpoints } from './route-endpoints-model';
import type { PlanningStop, RouteServiceDirection } from './route-planning-model';
import type {
  StopMapCoordinates,
  GoogleDrivingLocation,
} from '../StopManagement/AddStopComponents/google-stop-maps';

type Direction = Exclude<RouteServiceDirection, 'Both'>;

export type RouteMapTrip = {
  id: string;
  name?: string | null;
  direction: Direction;
  stops: readonly { stopId: string; order: number }[];
};

export type RouteMapDetails = {
  stops: readonly PlanningStop[];
  routeEndpoints?: RouteEndpoints | null;
  startPoint?: string | null;
  endPoint?: string | null;
};

type RouteMapSelection = {
  value: string;
  label: string;
  direction: Direction;
  trip?: RouteMapTrip;
};

type RouteMapWaypoint = { label: string; location?: GoogleDrivingLocation; needsSchoolGate?: true };

export function getRouteMapSelections(
  serviceDirection: RouteServiceDirection | null | undefined,
  trips: readonly RouteMapTrip[]
): RouteMapSelection[] {
  const directions: Direction[] = ['Pickup', 'Drop'];
  const availableDirections = serviceDirection
    ? directions.filter(
        (direction) => serviceDirection === 'Both' || serviceDirection === direction
      )
    : directions.filter((direction) => trips.some((trip) => trip.direction === direction));

  const previewDirections: Direction[] = availableDirections.length
    ? availableDirections
    : ['Pickup'];
  return previewDirections.flatMap<RouteMapSelection>((direction) => {
    const matchingTrips = trips.filter((trip) => trip.direction === direction);
    if (!matchingTrips.length) return [{ value: direction, label: direction, direction }];
    return matchingTrips.map((trip, index) => ({
      value: `trip:${trip.id}`,
      label: `${direction} · ${trip.name?.trim() || `Trip ${index + 1}`}`,
      direction,
      trip,
    }));
  });
}

function locationAt(point?: { latitude?: number | null; longitude?: number | null } | null) {
  const { latitude, longitude } = point ?? {};
  if (
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  )
    return { latitude, longitude };
  return undefined;
}

function placeLocation(id?: string | null) {
  const placeId = id?.trim();
  return placeId ? { placeId } : undefined;
}

function stopLocation(stop?: PlanningStop) {
  return locationAt(stop) ?? placeLocation(stop?.googlePlaceId);
}

function endpointWaypoint(
  position: 'Start' | 'End',
  endpoint: RouteEndpoint | null | undefined,
  stops: ReadonlyMap<string, PlanningStop>,
  schoolGate?: StopMapCoordinates | null
): RouteMapWaypoint {
  const selectedStop = endpoint?.stopId ? stops.get(endpoint.stopId) : undefined;
  const name =
    endpoint?.label?.trim() ||
    selectedStop?.stopName ||
    (endpoint?.source === 'School'
      ? schoolEndpointLabel
      : endpoint?.source === 'Map'
        ? 'Google Maps location'
        : undefined);
  const label = name ? `${position} (${name})` : `${position} point`;

  switch (endpoint?.source) {
    case 'School': {
      const location = locationAt(endpoint) ?? locationAt(schoolGate);
      return location ? { label, location } : { label, needsSchoolGate: true };
    }
    case 'Stop':
    case 'Map': {
      const location =
        locationAt(endpoint) ?? stopLocation(selectedStop) ?? placeLocation(endpoint.placeId);
      return location ? { label, location } : { label };
    }
    default:
      return { label };
  }
}

export function getRouteMapWaypoints(
  { direction, trip }: RouteMapSelection,
  details: RouteMapDetails,
  schoolGate?: StopMapCoordinates | null
): RouteMapWaypoint[] {
  const stops = new Map(details.stops.map((stop) => [stop.stopId, stop]));
  const ordered = [...(trip?.stops ?? details.stops)].sort(
    (first, second) => first.order - second.order
  );
  if (!trip && direction === 'Drop') ordered.reverse();
  const endpoints = restoreRouteEndpoints(details);
  const [start, end] = routeEndpointPairs[direction];

  return [
    endpointWaypoint('Start', endpoints[start], stops, schoolGate),
    ...ordered.map(({ stopId }, index) => {
      const stop = stops.get(stopId);
      const label = stop ? `${index + 1}. ${stop.stopName}` : `Stop ${index + 1}`;
      const location = stopLocation(stop);
      return location ? { label, location } : { label };
    }),
    endpointWaypoint('End', endpoints[end], stops, schoolGate),
  ];
}
