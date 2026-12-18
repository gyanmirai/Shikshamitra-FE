import { it, vi, expect, afterEach } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('requests a driving route between the saved gate and stop and converts meters to kilometers', async () => {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-browser-key');
  const computeRoutes = vi.fn().mockResolvedValue({ routes: [{ distanceMeters: 4826 }] });
  const importLibrary = vi.fn().mockResolvedValue({ Route: { computeRoutes } });
  vi.stubGlobal('google', { maps: { importLibrary } });

  const { getGoogleStopRoadDistance } = await import('./google-stop-maps');
  const gate = { latitude: 21.1, longitude: 72.8 };
  const stop = { latitude: 21.2, longitude: 72.9 };
  expect(await getGoogleStopRoadDistance(gate, stop)).toBe(4.83);
  expect(importLibrary).toHaveBeenCalledExactlyOnceWith('routes');
  expect(computeRoutes).toHaveBeenCalledExactlyOnceWith({
    origin: { lat: 21.1, lng: 72.8 },
    destination: { lat: 21.2, lng: 72.9 },
    travelMode: 'DRIVING',
    fields: ['distanceMeters'],
  });
});

it('shares a Places session across lookups and resolves only the selected suggestion', async () => {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-browser-key');
  const session = {};
  const fetchFields = vi.fn();
  const toPlace = vi.fn(() => ({
    fetchFields,
    location: { lat: () => 21.1, lng: () => 72.2 },
  }));
  const fetchAutocompleteSuggestions = vi.fn().mockResolvedValue({
    suggestions: [
      { placePrediction: null },
      { placePrediction: { placeId: 'school', text: 'Lakeview School', toPlace } },
    ],
  });
  vi.stubGlobal('google', {
    maps: {
      importLibrary: async () => ({
        AutocompleteSessionToken: function Token() {
          return session;
        },
        AutocompleteSuggestion: { fetchAutocompleteSuggestions },
      }),
    },
  });

  const { createGoogleStopSearch } = await import('./google-stop-maps');
  const search = createGoogleStopSearch();
  await search('Lakeview');
  const options = await search('Lakeview School, Surat');

  expect(fetchAutocompleteSuggestions.mock.calls).toEqual([
    [{ input: 'Lakeview', region: 'in', sessionToken: session }],
    [{ input: 'Lakeview School, Surat', region: 'in', sessionToken: session }],
  ]);
  expect(options.map(({ id, label }) => ({ id, label }))).toEqual([
    { id: 'school', label: 'Lakeview School' },
  ]);
  expect(toPlace).not.toHaveBeenCalled();
  expect(await options[0].resolve()).toMatchObject({
    id: 'school',
    latitude: 21.1,
    longitude: 72.2,
  });
  expect(fetchFields).toHaveBeenCalledOnce();
});

it('mounts a Google marker and moves it without reconstructing the map', async () => {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-browser-key');
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID', 'test-map-id');
  const map = { setCenter: vi.fn() };
  const marker = { map, position: { lat: 0, lng: 0 } };
  function MapMock() {
    return map;
  }
  function MarkerMock() {
    return marker;
  }
  const createMap = vi.fn(MapMock);
  const createMarker = vi.fn(MarkerMock);
  const importLibrary = vi.fn(async (name: string) =>
    name === 'maps' ? { Map: createMap } : { AdvancedMarkerElement: createMarker }
  );
  vi.stubGlobal('google', { maps: { importLibrary } });

  const { loadGoogleStopMap } = await import('./google-stop-maps');
  const mountMap = await loadGoogleStopMap();
  const host = document.createElement('div');
  const preview = mountMap(host, { latitude: 0, longitude: 73.85 });

  expect(createMap).toHaveBeenCalledWith(
    host,
    expect.objectContaining({
      center: { lat: 0, lng: 73.85 },
      mapId: 'test-map-id',
    })
  );
  expect(createMarker).toHaveBeenCalledWith({
    map,
    position: { lat: 0, lng: 73.85 },
    title: 'Stop location',
  });

  preview.moveTo({ latitude: 18.52, longitude: 0 });
  expect(map.setCenter).toHaveBeenCalledWith({ lat: 18.52, lng: 0 });
  expect(marker.position).toEqual({ lat: 18.52, lng: 0 });
  expect(createMap).toHaveBeenCalledTimes(1);
  expect(createMarker).toHaveBeenCalledTimes(1);

  preview.dispose();
  expect(marker.map).toBeNull();
});

it('publishes the school pin selected on the map and removes its listeners on close', async () => {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-browser-key');
  const remove = vi.fn();
  const map = {
    setCenter: vi.fn(),
    addListener: vi.fn((_event: string, _handler: (value: unknown) => void) => ({ remove })),
  };
  const marker = {
    map,
    position: { lat: 21, lng: 72 },
    gmpDraggable: true,
    addListener: vi.fn(() => ({ remove })),
  };
  function MapMock() {
    return map;
  }
  function MarkerMock() {
    return marker;
  }
  const createMap = vi.fn(MapMock);
  const createMarker = vi.fn(MarkerMock);
  vi.stubGlobal('google', {
    maps: {
      importLibrary: async (name: string) =>
        name === 'maps' ? { Map: createMap } : { AdvancedMarkerElement: createMarker },
    },
  });
  const { loadGoogleStopMap } = await import('./google-stop-maps');
  const mountMap = await loadGoogleStopMap();
  const onPinChange = vi.fn();
  const host = document.createElement('div');
  const preview = mountMap(
    host,
    { latitude: 21, longitude: 72 },
    {
      pinLabel: 'School bus gate',
      colorScheme: 'DARK',
      onPinChange,
    }
  );
  expect(createMap).toHaveBeenCalledWith(host, expect.objectContaining({ colorScheme: 'DARK' }));
  expect(createMarker).toHaveBeenCalledWith(expect.objectContaining({ gmpDraggable: true }));
  expect(map.addListener).toHaveBeenCalledWith('click', expect.any(Function));
  expect(marker.addListener).toHaveBeenCalledWith('dragend', expect.any(Function));
  map.addListener.mock.calls[0][1]({ latLng: { lat: () => 21.1, lng: () => 72.2 } });
  expect(onPinChange).toHaveBeenCalledWith({ latitude: 21.1, longitude: 72.2 });
  preview.setPinEnabled(false);
  expect(marker.gmpDraggable).toBe(false);
  preview.dispose();
  expect(remove).toHaveBeenCalledTimes(2);
});
