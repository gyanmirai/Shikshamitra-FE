import { it, vi, expect, afterEach } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const point = (latitude: number) => ({ latitude, longitude: 72 });
const mapPoint = (lat: number) => ({ lat, lng: 72 });

function stubMapLibraries() {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-browser-key');
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID', 'test-map-id');
  const computeRoutes = vi.fn(({ origin, destination }) =>
    Promise.resolve({ routes: [{ path: [origin, destination] }] })
  );
  const maps = { fitBounds: vi.fn() };
  const setMap = vi.fn();
  const extend = vi.fn();
  const fetchFields = vi.fn().mockResolvedValue(undefined);
  function MapMock() {
    return maps;
  }
  function PolylineMock() {
    return { setMap };
  }
  function BoundsMock() {
    return { extend };
  }
  function MarkerMock(options: { map: unknown }) {
    return options;
  }
  function PlaceMock() {
    return { fetchFields, location: { lat: () => 31, lng: () => 72 } };
  }
  const createMap = vi.fn(MapMock);
  const createPolyline = vi.fn(PolylineMock);
  const createBounds = vi.fn(BoundsMock);
  const createMarker = vi.fn(MarkerMock);
  const createPlace = vi.fn(PlaceMock);
  const libraries: Record<string, unknown> = {
    core: { LatLngBounds: createBounds },
    maps: { Map: createMap, Polyline: createPolyline },
    marker: { AdvancedMarkerElement: createMarker },
    places: { Place: createPlace },
    routes: { Route: { computeRoutes } },
  };
  vi.stubGlobal('google', { maps: { importLibrary: async (name: string) => libraries[name] } });
  return {
    computeRoutes,
    createMap,
    createPolyline,
    setMap,
    createMarker,
    fetchFields,
    createPlace,
  };
}

it('keeps all road segments ordered across the waypoint limit and removes the map on disposal', async () => {
  const { computeRoutes, createPolyline, setMap } = stubMapLibraries();
  const { loadGoogleDrivingRouteMap } =
    await import('../StopManagement/AddStopComponents/google-stop-maps');
  const points = [0, 0, ...Array.from({ length: 29 }, (_, index) => index + 1)].map((latitude) => ({
    label: `Location ${latitude}`,
    location: point(latitude),
  }));

  const mount = await loadGoogleDrivingRouteMap(points, new AbortController().signal);
  const preview = mount(document.createElement('div'), {
    colorScheme: 'LIGHT',
    strokeColor: 'blue',
  });

  expect(computeRoutes.mock.calls.map(([request]) => request)).toEqual([
    {
      origin: mapPoint(0),
      destination: mapPoint(26),
      travelMode: 'DRIVING',
      intermediates: Array.from({ length: 25 }, (_, index) => ({ location: mapPoint(index + 1) })),
      fields: ['path'],
    },
    {
      origin: mapPoint(26),
      destination: mapPoint(29),
      travelMode: 'DRIVING',
      intermediates: [27, 28].map((latitude) => ({ location: mapPoint(latitude) })),
      fields: ['path'],
    },
  ]);
  expect(createPolyline.mock.calls).toHaveLength(2);
  preview.dispose();
  expect(setMap.mock.calls).toEqual([[null], [null]]);
});

it('resolves a saved place through Google without sending its display label as an address', async () => {
  const { computeRoutes, createPlace, fetchFields } = stubMapLibraries();
  const { loadGoogleDrivingRouteMap } =
    await import('../StopManagement/AddStopComponents/google-stop-maps');

  await loadGoogleDrivingRouteMap(
    [
      { label: 'Starting point', location: { placeId: 'known-place' } },
      { label: 'End point', location: point(32) },
    ],
    new AbortController().signal
  );

  expect(createPlace).toHaveBeenCalledExactlyOnceWith({ id: 'known-place' });
  expect(fetchFields).toHaveBeenCalledExactlyOnceWith({ fields: ['location'] });
  expect(computeRoutes).toHaveBeenCalledWith(expect.objectContaining({ origin: mapPoint(31) }));
});

it('rejects the whole route if Google cannot supply a road path for a segment', async () => {
  const { computeRoutes, createMap } = stubMapLibraries();
  computeRoutes.mockResolvedValueOnce({ routes: [] });
  const { loadGoogleDrivingRouteMap } =
    await import('../StopManagement/AddStopComponents/google-stop-maps');

  await expect(
    loadGoogleDrivingRouteMap(
      [
        { label: 'Starting point', location: point(1) },
        { label: 'End point', location: point(2) },
      ],
      new AbortController().signal
    )
  ).rejects.toThrow('driving route');
  expect(createMap).not.toHaveBeenCalled();
});
