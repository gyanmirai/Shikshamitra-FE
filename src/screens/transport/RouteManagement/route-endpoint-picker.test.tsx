import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';

import { RouteEndpointPicker } from './route-endpoint-picker';

const provider = vi.hoisted(() => ({
  useStops: vi.fn(),
  searchMaps: vi.fn(),
  loadPlace: vi.fn(),
  resolvePlace: vi.fn(),
  refetchStops: vi.fn(),
}));

vi.mock('src/redux/transport/vehicle-management/route-planning-api', () => ({
  useGetRouteStopOptionsQuery: provider.useStops,
}));

vi.mock('../StopManagement/AddStopComponents/google-stop-maps', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../StopManagement/AddStopComponents/google-stop-maps')
  >()),
  googleStopMapsConfigured: true,
  loadGoogleStopPlace: provider.loadPlace,
  createGoogleStopSearch: () => provider.searchMaps,
}));

const schoolGate = {
  id: 'gate-1',
  stopName: 'School Bus Gate',
  latitude: 21.14,
  longitude: 72.88,
};

beforeEach(() => {
  vi.resetAllMocks();
  provider.useStops.mockReturnValue({ currentData: [schoolGate] });
});

it('loads stops on open and passes the selected stop identity to the route form', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  renderWithTransportYear(
    <RouteEndpointPicker
      label="Drop start point"
      academicYearId="year-1"
      value={null}
      onChange={onChange}
    />
  );

  expect(provider.useStops).toHaveBeenLastCalledWith(
    { academicYearId: 'year-1', search: '' },
    { skip: true }
  );
  await user.click(screen.getByRole('combobox', { name: /drop start point/i }));
  expect(provider.useStops).toHaveBeenLastCalledWith(
    { academicYearId: 'year-1', search: '' },
    { skip: false }
  );
  await user.click(
    within(screen.getByRole('listbox')).getByRole('option', { name: schoolGate.stopName })
  );
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    source: 'Stop',
    stopId: schoolGate.id,
    label: schoolGate.stopName,
    latitude: schoolGate.latitude,
    longitude: schoolGate.longitude,
  });
});

it('searches Maps from the open dropdown and returns the Google location to the same field', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const place = { id: 'maps-1', label: 'Library Junction', latitude: 21.131, longitude: 72.85 };
  provider.searchMaps.mockResolvedValue([{ ...place, resolve: provider.resolvePlace }]);
  provider.resolvePlace.mockResolvedValue(place);
  renderWithTransportYear(
    <RouteEndpointPicker
      label="Drop start point"
      academicYearId="year-1"
      value={null}
      onChange={onChange}
    />
  );

  await user.click(screen.getByRole('combobox', { name: /drop start point/i }));
  await user.keyboard('{End}{Enter}');
  expect(onChange).not.toHaveBeenCalled();
  const mapSearch = screen.getByPlaceholderText('Search for a place or address');
  expect(mapSearch).toHaveFocus();
  await user.type(mapSearch, 'Library');
  await user.click(await screen.findByRole('option', { name: place.label }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    source: 'Map',
    placeId: place.id,
    label: place.label,
    latitude: place.latitude,
    longitude: place.longitude,
  });
  expect(screen.getByPlaceholderText('Search saved stops')).toHaveFocus();
});

it('keeps a selected endpoint visible on stop lookup failure and offers a retry', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  provider.useStops.mockReturnValue({
    currentData: undefined,
    isError: true,
    error: { status: 503 },
    refetch: provider.refetchStops,
  });
  renderWithTransportYear(
    <RouteEndpointPicker
      label="Pickup end point"
      academicYearId="year-1"
      value={{ source: 'Legacy', label: 'Previous route endpoint' }}
      onChange={onChange}
    />
  );

  const field = screen.getByRole('combobox', { name: /pickup end point/i });
  expect(field).toHaveValue('Previous route endpoint');
  await user.click(field);
  const list = within(screen.getByRole('listbox'));
  expect(list.getByRole('option', { name: 'Search on Google Maps' })).toBeVisible();
  await user.click(list.getByRole('option', { name: 'Retry stop search' }));
  expect(provider.refetchStops).toHaveBeenCalledOnce();
  expect(field).toHaveValue('Previous route endpoint');
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('listbox')).toBeVisible();
});

it('restores a saved Google place label once for two endpoints sharing the place ID', async () => {
  provider.loadPlace.mockResolvedValue({ label: 'Library Junction' });
  const value = {
    source: 'Map',
    placeId: 'library',
    label: 'Google Maps location',
  } as const;
  renderWithTransportYear(
    <>
      <RouteEndpointPicker
        label="Pickup start point"
        value={value}
        academicYearId="year-1"
        onChange={vi.fn()}
      />
      <RouteEndpointPicker
        label="Drop end point"
        value={value}
        academicYearId="year-1"
        onChange={vi.fn()}
      />
    </>
  );

  expect(await screen.findAllByDisplayValue('Library Junction')).toHaveLength(2);
  expect(provider.loadPlace).toHaveBeenCalledExactlyOnceWith('library');
});
