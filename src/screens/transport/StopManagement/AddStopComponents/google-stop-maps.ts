export type StopMapCoordinates = { latitude: number; longitude: number };

export type StopGooglePlace = StopMapCoordinates & {
  id: string;
  label: string;
  landmark: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  pinCode: string | null;
};

export type StopPlaceSuggestion = {
  id: string;
  label: string;
  getDetails: () => Promise<StopGooglePlace>;
};

type GoogleMapPoint = { lat: number; lng: number };
type GoogleMap = { setCenter: (point: GoogleMapPoint) => void };
type GoogleMarker = {
  map: GoogleMap | null;
  position: GoogleMapPoint;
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
type GooglePlacesLibrary = {
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: {
      input: string;
      region: string;
      sessionToken: object;
    }) => Promise<{ suggestions: { placePrediction?: GooglePrediction | null }[] }>;
  };
  Place: new (options: { id: string }) => GooglePlace;
};

type GoogleMapsLibrary = {
  Map: new (
    container: HTMLElement,
    options: {
      center: GoogleMapPoint;
      zoom: number;
      mapId: string;
      gestureHandling: 'cooperative';
      disableDefaultUI: boolean;
      zoomControl: boolean;
      clickableIcons: boolean;
    }
  ) => GoogleMap;
};
type GoogleMarkerLibrary = {
  AdvancedMarkerElement: new (options: {
    map: GoogleMap;
    position: GoogleMapPoint;
    title: string;
  }) => GoogleMarker;
};

type GoogleMaps = {
  importLibrary(name: 'places'): Promise<GooglePlacesLibrary>;
  importLibrary(name: 'maps'): Promise<GoogleMapsLibrary>;
  importLibrary(name: 'marker'): Promise<GoogleMarkerLibrary>;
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

  const landmark = place.displayName?.trim() || null;
  const address = place.formattedAddress?.trim();
  const [firstLine, ...remainingLines] = address?.split(',').map((part) => part.trim()) ?? [];
  const pinCode = place.addressComponents?.find(({ types }) =>
    types.includes('postal_code')
  )?.longText;

  return {
    id,
    label: suggestion || address || landmark || 'Selected location',
    latitude,
    longitude,
    landmark,
    addressLine1: firstLine || null,
    addressLine2: remainingLines.filter(Boolean).join(', ') || null,
    pinCode: pinCode?.trim() || null,
  };
}

export async function createGoogleStopSearch() {
  const maps = await loadMaps();
  const { AutocompleteSessionToken, AutocompleteSuggestion } = await maps.importLibrary('places');
  const sessionToken = new AutocompleteSessionToken();

  return async (input: string): Promise<StopPlaceSuggestion[]> => {
    const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input,
      region: 'in',
      sessionToken,
    });
    return suggestions.flatMap(({ placePrediction }) => {
      if (!placePrediction) return [];
      const id = placePrediction.placeId;
      const label = placePrediction.text.toString();
      return [
        { id, label, getDetails: () => getPlaceDetails(placePrediction.toPlace(), id, label) },
      ];
    });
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

export async function loadGoogleStopMap() {
  const maps = await loadMaps();
  const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
    maps.importLibrary('maps'),
    maps.importLibrary('marker'),
  ]);

  return function mountMap(container: HTMLElement, coordinates: StopMapCoordinates) {
    const position = mapPoint(coordinates);
    const map = new Map(container, {
      center: position,
      zoom: 16,
      mapId,
      gestureHandling: 'cooperative',
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: false,
    });
    const marker = new AdvancedMarkerElement({ map, position, title: 'Stop location' });
    return {
      moveTo(nextCoordinates: StopMapCoordinates) {
        const point = mapPoint(nextCoordinates);
        map.setCenter(point);
        marker.position = point;
      },
      dispose() {
        marker.map = null;
        container.replaceChildren();
      },
    };
  };
}
