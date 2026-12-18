export type StopMapCoordinates = { latitude: number; longitude: number };
export type StopMapColorScheme = 'DARK' | 'LIGHT';
export type GoogleDrivingLocation = StopMapCoordinates | { placeId: string };
export type GoogleDrivingWaypoint = { label: string; location: GoogleDrivingLocation };

export type StopGooglePlace = StopMapCoordinates & {
  id: string;
  label: string;
  landmark: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  pinCode: string | null;
};

type GoogleMapPoint = { lat: number; lng: number };
type GoogleBounds = { extend: (point: GoogleMapPoint) => void };
type GooglePinEvent = { latLng?: { lat: () => number; lng: () => number } | null };
type GoogleMapListener = { remove: () => void };
type GoogleMap = {
  setCenter: (point: GoogleMapPoint) => void;
  fitBounds: (bounds: GoogleBounds, padding: number) => void;
  addListener: (event: 'click', handler: (event: GooglePinEvent) => void) => GoogleMapListener;
};
type GoogleMarker = {
  map: GoogleMap | null;
  position: GoogleMapPoint;
  gmpDraggable: boolean;
  addListener: (event: 'dragend', handler: (event: GooglePinEvent) => void) => GoogleMapListener;
};

type GoogleAddressComponent = { longText: string; types: string[] };
type GooglePlace = {
  id: string;
  displayName?: string | null;
  formattedAddress?: string | null;
  addressComponents?: GoogleAddressComponent[] | null;
  location?: { lat: () => number; lng: () => number } | null;
  fetchFields: (request: { fields: string[] }) => Promise<unknown>;
};
type GooglePrediction = {
  placeId: string;
  text: { toString: () => string };
  toPlace: () => GooglePlace;
};

export type GoogleStopSuggestion = {
  id: string;
  label: string;
  resolve: () => Promise<StopGooglePlace>;
};

export type GoogleStopAutocomplete = HTMLElement & {
  value: string;
  disabled: boolean;
  noClearButton: boolean;
};

type GooglePlacesLibrary = {
  PlaceAutocompleteElement: new (options: {
    description: string;
    placeholder: string;
    requestedRegion: string;
    disabled: boolean;
    noClearButton: boolean;
  }) => GoogleStopAutocomplete;
  Place: new (options: { id: string }) => GooglePlace;
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: {
      input: string;
      sessionToken: object;
      region: string;
    }) => Promise<{ suggestions: { placePrediction?: GooglePrediction | null }[] }>;
  };
};

type GoogleMapsLibrary = {
  Map: new (
    container: HTMLElement,
    options: {
      center: GoogleMapPoint;
      zoom: number;
      mapId: string;
      colorScheme?: StopMapColorScheme;
      gestureHandling: 'cooperative';
      disableDefaultUI: boolean;
      zoomControl: boolean;
      clickableIcons: boolean;
    }
  ) => GoogleMap;
  Polyline: new (options: {
    map: GoogleMap;
    path: GoogleMapPoint[];
    strokeColor: string;
    strokeWeight: number;
  }) => { setMap: (map: GoogleMap | null) => void };
};
type GoogleMarkerLibrary = {
  AdvancedMarkerElement: new (options: {
    map: GoogleMap;
    position: GoogleMapPoint;
    title: string;
    gmpDraggable?: boolean;
  }) => GoogleMarker;
};

type GoogleRoutesLibrary = {
  Route: {
    computeRoutes: (request: {
      origin: GoogleMapPoint;
      destination: GoogleMapPoint;
      travelMode: 'DRIVING';
      intermediates?: { location: GoogleMapPoint }[];
      fields: ['distanceMeters'] | ['path'];
    }) => Promise<{ routes?: { distanceMeters?: number; path?: GoogleMapPoint[] }[] }>;
  };
};

type GoogleMaps = {
  importLibrary(name: 'core'): Promise<{ LatLngBounds: new () => GoogleBounds }>;
  importLibrary(name: 'places'): Promise<GooglePlacesLibrary>;
  importLibrary(name: 'maps'): Promise<GoogleMapsLibrary>;
  importLibrary(name: 'marker'): Promise<GoogleMarkerLibrary>;
  importLibrary(name: 'routes'): Promise<GoogleRoutesLibrary>;
};

type GoogleMapsWindow = Window & {
  google?: { maps?: GoogleMaps };
  gm_authFailure?: () => void;
  shikshaMitraStopMapsReady?: () => void;
};

const browserKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID?.trim() || 'DEMO_MAP_ID';
const placeFields = ['location', 'displayName', 'formattedAddress', 'addressComponents'];
const sdkLoadTimeoutMs = 15_000;
export const googleStopMapsConfigured = Boolean(browserKey);

let mapsPromise: Promise<GoogleMaps> | undefined;
let authorizationFailure: Error | undefined;
const authFailureListeners = new Set<() => void>();

export function onGoogleStopMapsAuthorizationFailure(listener: () => void) {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

function loadMaps(): Promise<GoogleMaps> {
  if (!browserKey) return Promise.reject(new Error('Google Maps is not configured.'));
  if (authorizationFailure) return Promise.reject(authorizationFailure);
  if (mapsPromise) return mapsPromise;

  const browser: GoogleMapsWindow = window;
  if (browser.google?.maps?.importLibrary) return Promise.resolve(browser.google.maps);

  mapsPromise = new Promise<GoogleMaps>((resolve, reject) => {
    const script = document.createElement('script');
    const oldAuthFailure = browser.gm_authFailure;
    const fail = (error: Error) => {
      cleanup();
      script.remove();
      browser.gm_authFailure = oldAuthFailure;
      reject(error);
    };
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      delete browser.shikshaMitraStopMapsReady;
      script.onerror = null;
    };
    const timeoutId = window.setTimeout(
      () => fail(new Error('Google Maps took too long to load.')),
      sdkLoadTimeoutMs
    );

    browser.gm_authFailure = () => {
      authorizationFailure = new Error('Google Maps could not authorize this site.');
      fail(authorizationFailure);
      authFailureListeners.forEach((listener) => listener());
      oldAuthFailure?.();
    };
    browser.shikshaMitraStopMapsReady = () => {
      const maps = browser.google?.maps;
      if (maps?.importLibrary) {
        cleanup();
        resolve(maps);
      } else {
        fail(new Error('Google Maps did not finish loading.'));
      }
    };

    const query = new URLSearchParams({
      key: browserKey,
      callback: 'shikshaMitraStopMapsReady',
      loading: 'async',
      v: 'weekly',
    });
    script.async = true;
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    script.nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
    script.onerror = () => fail(new Error('Google Maps could not be loaded.'));
    document.head.append(script);
  }).catch((error: unknown) => {
    mapsPromise = undefined;
    throw error;
  });

  return mapsPromise;
}

async function getPlaceDetails(
  place: GooglePlace,
  id: string,
  suggestion?: string
): Promise<StopGooglePlace> {
  await place.fetchFields({ fields: placeFields });
  const coordinates = getPlaceCoordinates(place);
  const landmark = place.displayName?.trim() || null;
  const address = place.formattedAddress?.trim();
  const [firstLine, ...remainingLines] = address?.split(',').map((part) => part.trim()) ?? [];
  const pinCode = place.addressComponents?.find(({ types }) =>
    types.includes('postal_code')
  )?.longText;

  return {
    id,
    label: suggestion || address || landmark || 'Selected location',
    ...coordinates,
    landmark,
    addressLine1: firstLine || null,
    addressLine2: remainingLines.filter(Boolean).join(', ') || null,
    pinCode: pinCode?.trim() || null,
  };
}

function getPlaceCoordinates(place: GooglePlace): StopMapCoordinates {
  const latitude = place.location?.lat();
  const longitude = place.location?.lng();
  if (
    latitude == null ||
    longitude == null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new Error('This place does not have a map position.');
  }

  return { latitude, longitude };
}

export async function loadGoogleStopAutocomplete() {
  const maps = await loadMaps();
  const { PlaceAutocompleteElement } = await maps.importLibrary('places');
  return PlaceAutocompleteElement;
}

export function loadGoogleStopSelection(event: Event) {
  const { placePrediction } = event as Event & { placePrediction: GooglePrediction };
  // The selected prediction's Place carries the widget's autocomplete session token.
  return resolvePrediction(placePrediction);
}

function resolvePrediction(placePrediction: GooglePrediction) {
  return getPlaceDetails(
    placePrediction.toPlace(),
    placePrediction.placeId,
    placePrediction.text.toString()
  );
}

export function createGoogleStopSearch() {
  let sessionToken: object | undefined;

  return async (input: string): Promise<GoogleStopSuggestion[]> => {
    const maps = await loadMaps();
    const { AutocompleteSuggestion, AutocompleteSessionToken } = await maps.importLibrary('places');
    sessionToken ??= new AutocompleteSessionToken();
    const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input,
      region: 'in',
      sessionToken,
    });

    return suggestions.flatMap(({ placePrediction }) =>
      placePrediction
        ? [
            {
              id: placePrediction.placeId,
              label: placePrediction.text.toString(),
              resolve: () => resolvePrediction(placePrediction),
            },
          ]
        : []
    );
  };
}

export async function loadGoogleStopPlace(id: string) {
  const maps = await loadMaps();
  const { Place } = await maps.importLibrary('places');
  return getPlaceDetails(new Place({ id }), id);
}

const mapPoint = ({ latitude, longitude }: StopMapCoordinates): GoogleMapPoint => ({
  lat: latitude,
  lng: longitude,
});

export async function getGoogleStopRoadDistance(
  school: StopMapCoordinates,
  stop: StopMapCoordinates
) {
  if (school.latitude === stop.latitude && school.longitude === stop.longitude) return 0;

  const maps = await loadMaps();
  const { Route } = await maps.importLibrary('routes');
  const { routes } = await Route.computeRoutes({
    origin: mapPoint(school),
    destination: mapPoint(stop),
    travelMode: 'DRIVING',
    fields: ['distanceMeters'],
  });
  const meters = routes?.[0]?.distanceMeters;
  if (meters == null || !Number.isFinite(meters) || meters < 0) {
    throw new Error('Google Maps did not return a road distance.');
  }
  return Math.round(meters / 10) / 100;
}

const maxDrivingLegsPerRequest = 26;
const placeLookupBatchSize = 6;

export async function loadGoogleDrivingRouteMap(
  waypoints: readonly GoogleDrivingWaypoint[],
  signal: AbortSignal
) {
  const maps = await loadMaps();
  const placeIds = [
    ...new Set(
      waypoints.flatMap(({ location }) => ('placeId' in location ? [location.placeId] : []))
    ),
  ];
  const placeCoordinates = new Map<string, StopMapCoordinates>();
  if (placeIds.length) {
    const { Place } = await maps.importLibrary('places');
    for (let index = 0; index < placeIds.length; index += placeLookupBatchSize) {
      signal.throwIfAborted();
      // eslint-disable-next-line no-await-in-loop -- Limit concurrent Place Details requests.
      await Promise.all(
        placeIds.slice(index, index + placeLookupBatchSize).map(async (id) => {
          const place = new Place({ id });
          await place.fetchFields({ fields: ['location'] });
          placeCoordinates.set(id, getPlaceCoordinates(place));
        })
      );
    }
  }

  const ordered: GoogleMapPoint[] = [];
  const labels = new Map<string, { position: GoogleMapPoint; names: string[] }>();
  waypoints.forEach(({ label, location }) => {
    const coordinates = 'placeId' in location ? placeCoordinates.get(location.placeId) : location;
    if (!coordinates) throw new Error('Google Maps did not return a waypoint position.');

    const position = mapPoint(coordinates);
    const previous = ordered.at(-1);
    if (previous?.lat !== position.lat || previous.lng !== position.lng) ordered.push(position);

    const key = `${position.lat},${position.lng}`;
    const marker = labels.get(key);
    if (marker) marker.names.push(label);
    else labels.set(key, { position, names: [label] });
  });
  if (ordered.length < 2) throw new Error('A driving route needs two distinct map locations.');

  signal.throwIfAborted();
  const [{ Route }, { Map: GoogleMapView, Polyline }, { AdvancedMarkerElement }, { LatLngBounds }] =
    await Promise.all([
      maps.importLibrary('routes'),
      maps.importLibrary('maps'),
      maps.importLibrary('marker'),
      maps.importLibrary('core'),
    ]);

  const paths: GoogleMapPoint[][] = [];
  // A request supports 25 intermediate stops. Each chunk shares its end with the next start.
  for (let start = 0; start < ordered.length - 1; start += maxDrivingLegsPerRequest) {
    signal.throwIfAborted();
    const end = Math.min(start + maxDrivingLegsPerRequest, ordered.length - 1);
    // eslint-disable-next-line no-await-in-loop -- Send one route chunk at a time and stop on failure.
    const { routes } = await Route.computeRoutes({
      origin: ordered[start],
      destination: ordered[end],
      intermediates: ordered.slice(start + 1, end).map((location) => ({ location })),
      travelMode: 'DRIVING',
      fields: ['path'],
    });
    const path = routes?.[0]?.path;
    if (!path || path.length < 2) throw new Error('Google Maps did not return a driving route.');
    paths.push(path);
  }

  return function mountMap(
    container: HTMLElement,
    { colorScheme, strokeColor }: { colorScheme: StopMapColorScheme; strokeColor: string }
  ) {
    const map = new GoogleMapView(container, {
      center: ordered[0],
      zoom: 12,
      mapId,
      colorScheme,
      gestureHandling: 'cooperative',
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: false,
    });
    const bounds = new LatLngBounds();
    const polylines = paths.map((path) => {
      path.forEach((point) => bounds.extend(point));
      return new Polyline({ map, path, strokeColor, strokeWeight: 4 });
    });
    const markers = Array.from(labels.values(), ({ position, names }) => {
      bounds.extend(position);
      return new AdvancedMarkerElement({ map, position, title: names.join(' · ') });
    });
    map.fitBounds(bounds, 32);

    return {
      dispose() {
        polylines.forEach((polyline) => polyline.setMap(null));
        markers.forEach((marker) => {
          marker.map = null;
        });
        container.replaceChildren();
      },
    };
  };
}

export async function loadGoogleStopMap() {
  const maps = await loadMaps();
  const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
    maps.importLibrary('maps'),
    maps.importLibrary('marker'),
  ]);

  return function mountMap(
    container: HTMLElement,
    coordinates: StopMapCoordinates,
    options?: {
      pinLabel: string;
      colorScheme?: StopMapColorScheme;
      onPinChange?: (point: StopMapCoordinates) => void;
    }
  ) {
    const position = mapPoint(coordinates);
    const map = new Map(container, {
      center: position,
      zoom: 16,
      mapId,
      ...(options?.colorScheme && { colorScheme: options.colorScheme }),
      gestureHandling: 'cooperative',
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: false,
    });
    const marker = new AdvancedMarkerElement({
      map,
      position,
      title: options?.pinLabel ?? 'Stop location',
      ...(options?.onPinChange ? { gmpDraggable: true } : {}),
    });
    const selectPin = ({ latLng }: GooglePinEvent) => {
      if (latLng) options?.onPinChange?.({ latitude: latLng.lat(), longitude: latLng.lng() });
    };
    const listeners = options?.onPinChange
      ? [map.addListener('click', selectPin), marker.addListener('dragend', selectPin)]
      : [];
    return {
      moveTo(nextCoordinates: StopMapCoordinates) {
        const point = mapPoint(nextCoordinates);
        map.setCenter(point);
        marker.position = point;
      },
      setPinEnabled(enabled: boolean) {
        marker.gmpDraggable = enabled;
      },
      dispose() {
        listeners.forEach((listener) => listener.remove());
        marker.map = null;
        container.replaceChildren();
      },
    };
  };
}
