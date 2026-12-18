import { useState, useEffect } from 'react';

import {
  loadGoogleStopPlace,
  googleStopMapsConfigured,
} from '../StopManagement/AddStopComponents/google-stop-maps';

import type { RouteEndpoint } from './route-endpoints-model';

const googleLocationLabel = 'Google Maps location';
const pendingLabels = new Map<string, Promise<string>>();

function loadLabel(placeId: string) {
  const pending = pendingLabels.get(placeId);
  if (pending) return pending;

  const request = loadGoogleStopPlace(placeId)
    .then(({ label }) => label)
    .finally(() => pendingLabels.delete(placeId));
  pendingLabels.set(placeId, request);
  return request;
}

export function useRouteEndpointLabel(endpoint?: RouteEndpoint | null) {
  const savedLabel = endpoint?.label?.trim();
  const isMap = endpoint?.source === 'Map';
  const placeId =
    isMap && (!savedLabel || savedLabel === googleLocationLabel) ? endpoint.placeId : null;
  const [resolved, setResolved] = useState<{ placeId: string; label: string }>();

  useEffect(() => {
    if (!placeId || resolved?.placeId === placeId || !googleStopMapsConfigured) return undefined;

    let active = true;
    loadLabel(placeId).then(
      (label) => {
        if (active) setResolved({ placeId, label });
      },
      () => {
        /* A stored Place ID remains usable when Google Maps is unavailable. */
      }
    );
    return () => {
      active = false;
    };
  }, [placeId, resolved?.placeId]);

  return (
    (resolved?.placeId === placeId && resolved?.label) ||
    savedLabel ||
    (isMap ? googleLocationLabel : '')
  );
}
