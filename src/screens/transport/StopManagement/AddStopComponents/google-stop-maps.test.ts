import { it, vi, expect, afterEach } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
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
