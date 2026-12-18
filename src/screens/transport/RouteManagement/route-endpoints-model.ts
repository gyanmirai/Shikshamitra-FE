import * as yup from 'yup';

import type { RouteServiceDirection } from './route-planning-model';

export type RouteEndpoint = {
  source: 'School' | 'Stop' | 'Map' | 'Legacy';
  label?: string | null;
  stopId?: string | null;
  placeId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export const routeEndpointPairs = {
  Pickup: ['pickupStart', 'pickupEnd'],
  Drop: ['dropStart', 'dropEnd'],
} as const;

export type RouteEndpointKey = (typeof routeEndpointPairs)[keyof typeof routeEndpointPairs][number];
export type RouteEndpoints = Partial<Record<RouteEndpointKey, RouteEndpoint | null>>;

export const routeEndpointLabels: Record<RouteEndpointKey, string> = {
  pickupStart: 'Pickup start point',
  pickupEnd: 'Pickup end point',
  dropStart: 'Drop start point',
  dropEnd: 'Drop end point',
};

export const schoolEndpointLabel = 'School bus gate';

export function getRouteEndpointKeys(
  direction: RouteServiceDirection
): readonly RouteEndpointKey[] {
  return direction === 'Both'
    ? [...routeEndpointPairs.Pickup, ...routeEndpointPairs.Drop]
    : routeEndpointPairs[direction];
}

export function restoreRouteEndpoints(route?: {
  routeEndpoints?: RouteEndpoints | null;
  startPoint?: string | null;
  endPoint?: string | null;
}): RouteEndpoints {
  if (route?.routeEndpoints) return route.routeEndpoints;
  const legacy = (label?: string | null): RouteEndpoint | null =>
    label?.trim() ? { source: 'Legacy', label: label.trim() } : null;
  const start = legacy(route?.startPoint);
  const end = legacy(route?.endPoint);
  return { pickupStart: start, pickupEnd: end, dropStart: end, dropEnd: start };
}

function endpointReference(endpoint?: RouteEndpoint | null): RouteEndpoint | null {
  switch (endpoint?.source) {
    case 'School':
      return { source: 'School' };
    case 'Stop':
      return { source: 'Stop', stopId: endpoint.stopId };
    case 'Map':
      return { source: 'Map', placeId: endpoint.placeId };
    case 'Legacy':
      return { source: 'Legacy', label: endpoint.label?.trim() };
    default:
      return null;
  }
}

export function buildRouteEndpointPayload(
  direction: RouteServiceDirection,
  points: RouteEndpoints
) {
  return Object.fromEntries(
    getRouteEndpointKeys(direction).map((key) => [key, endpointReference(points[key])])
  ) as RouteEndpoints;
}

export function sameRouteEndpoints(
  direction: RouteServiceDirection,
  earlier: RouteEndpoints,
  returned?: RouteEndpoints | null
) {
  return (
    returned != null &&
    getRouteEndpointKeys(direction).every(
      (key) =>
        JSON.stringify(endpointReference(earlier[key])) ===
        JSON.stringify(endpointReference(returned[key]))
    )
  );
}

function validEndpoint(value?: RouteEndpoint | null) {
  switch (value?.source) {
    case 'School':
      return true;
    case 'Stop':
      return Boolean(value.stopId);
    case 'Map':
      return Boolean(value.placeId);
    case 'Legacy':
      return Boolean(value.label?.trim());
    default:
      return false;
  }
}

export function routeEndpointsSchema(direction: RouteServiceDirection) {
  const fields = Object.fromEntries(
    getRouteEndpointKeys(direction).map((key) => [
      key,
      yup
        .mixed<RouteEndpoint>()
        .nullable()
        .test(
          'selected-endpoint',
          `Select a ${routeEndpointLabels[key].toLowerCase()}.`,
          validEndpoint
        ),
    ])
  );
  const directions = direction === 'Both' ? (['Pickup', 'Drop'] as const) : [direction];
  directions.forEach((service) => {
    const [start, end] = routeEndpointPairs[service];
    fields[end] = fields[end].test(
      'one-school-endpoint',
      `Use the saved school location for only one ${service.toLowerCase()} endpoint.`,
      (endpoint, { parent }: { parent: RouteEndpoints }) =>
        endpoint?.source !== 'School' || parent[start]?.source !== 'School'
    );
  });
  return yup.object(fields);
}
