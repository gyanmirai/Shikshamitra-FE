import { useState, StrictMode } from 'react';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { GoogleStopLocation } from './google-stop-location';

import type { StopGooglePlace, StopMapCoordinates } from './google-stop-maps';

const provider = vi.hoisted(() => ({
  loadWidget: vi.fn(),
  resolve: vi.fn(),
  mountMap: vi.fn(),
  movePin: vi.fn(),
  disposeMap: vi.fn(),
}));

vi.mock('./google-stop-maps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./google-stop-maps')>()),
  googleStopMapsConfigured: true,
  loadGoogleStopAutocomplete: provider.loadWidget,
  loadGoogleStopPlace: provider.resolve,
  loadGoogleStopMap: async () => provider.mountMap,
}));

class FakePlaceAutocomplete extends HTMLElement {
  value = '';

  disabled = false;

  noClearButton = false;
}

customElements.define('gmp-place-autocomplete', FakePlaceAutocomplete);

const library: StopGooglePlace = {
  id: 'place-library',
  label: 'City Library, Pune',
  latitude: 18.52,
  longitude: 73.85,
  landmark: 'City Library',
  addressLine1: 'Station Road',
  addressLine2: 'Pune, Maharashtra',
  pinCode: '411001',
};

beforeEach(() => {
  vi.resetAllMocks();
  provider.loadWidget.mockResolvedValue(FakePlaceAutocomplete);
  provider.mountMap.mockReturnValue({ moveTo: provider.movePin, dispose: provider.disposeMap });
});

function predictionEvent(fetchFields = vi.fn().mockResolvedValue(undefined)) {
  const toPlace = vi.fn(() => ({
    fetchFields,
    location: { lat: () => library.latitude, lng: () => library.longitude },
    displayName: library.landmark,
    formattedAddress: 'Station Road, Pune, Maharashtra',
    addressComponents: [{ types: ['postal_code'], longText: library.pinCode }],
  }));
  const event = Object.assign(new Event('gmp-select'), {
    placePrediction: {
      placeId: library.id,
      text: { toString: () => library.label },
      toPlace,
    },
  });

  return { event, toPlace, fetchFields };
}

it('mounts the Google widget and fetches details when it emits a selected prediction', async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const onClear = vi.fn();
  const onSelectionLoadingChange = vi.fn();
  const { event, toPlace, fetchFields } = predictionEvent();
  renderWithTransportYear(
    <GoogleStopLocation
      coordinates={null}
      onSelect={onSelect}
      onResolve={vi.fn()}
      onClear={onClear}
      onSelectionLoadingChange={onSelectionLoadingChange}
    />
  );

  const search = await screen.findByLabelText<FakePlaceAutocomplete>('Search on Google Maps');
  expect(search).toBeInstanceOf(FakePlaceAutocomplete);
  expect(screen.queryByText('Search on Google Maps')).not.toBeInTheDocument();
  expect(fireEvent.keyDown(search, { key: 'Enter', cancelable: true })).toBe(false);
  expect(fetchFields).not.toHaveBeenCalled();

  fireEvent(search, event);
  await waitFor(() => expect(onSelect).toHaveBeenCalledWith(library));
  expect(toPlace).toHaveBeenCalledTimes(1);
  expect(fetchFields).toHaveBeenCalledExactlyOnceWith({
    fields: ['location', 'displayName', 'formattedAddress', 'addressComponents'],
  });
  expect(onSelectionLoadingChange.mock.calls).toEqual([[true], [false]]);
  expect(search.noClearButton).toBe(true);

  await user.click(screen.getByRole('button', { name: 'Clear selected location' }));
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(search.noClearButton).toBe(false);
  expect(screen.queryByRole('button', { name: 'Clear selected location' })).not.toBeInTheDocument();
});

it('resolves the saved Place ID just once and mounts its map preview', async () => {
  const user = userEvent.setup();
  const onResolve = vi.fn();
  const onSelect = vi.fn();
  provider.resolve.mockResolvedValue(library);

  function EditStopLocation() {
    const [coordinates, setCoordinates] = useState<StopMapCoordinates | null>(null);
    return (
      <GoogleStopLocation
        existingPlaceId={library.id}
        coordinates={coordinates}
        onSelect={onSelect}
        onResolve={(place) => {
          onResolve(place);
          setCoordinates({ latitude: place.latitude, longitude: place.longitude });
        }}
        onClear={vi.fn()}
      />
    );
  }

  renderWithTransportYear(
    <StrictMode>
      <EditStopLocation />
    </StrictMode>
  );

  const search = await screen.findByLabelText<FakePlaceAutocomplete>('Search on Google Maps');
  await waitFor(() => expect(search.value).toBe(library.label));
  expect(provider.resolve).toHaveBeenCalledExactlyOnceWith(library.id);
  expect(onResolve).toHaveBeenCalledExactlyOnceWith(library);
  expect(onSelect).not.toHaveBeenCalled();
  expect(screen.getByRole('region', { name: 'Google Maps stop preview' })).toBeVisible();
  await waitFor(() =>
    expect(provider.mountMap).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLDivElement), {
      latitude: library.latitude,
      longitude: library.longitude,
    })
  );

  await user.click(screen.getByRole('button', { name: 'Full screen' }));
  const dialog = await screen.findByRole('dialog', { name: 'Stop Location' });
  expect(dialog).toContainElement(search);
  expect(search.value).toBe(library.label);
  expect(dialog).toContainElement(screen.getByRole('region', { name: 'Google Maps stop preview' }));
  await user.click(screen.getByRole('button', { name: 'Exit full screen' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(search).toBeInTheDocument();
  expect(provider.mountMap).toHaveBeenCalledOnce();
  expect(provider.disposeMap).not.toHaveBeenCalled();
});

it('restores search after the widget reports a provider error', async () => {
  const user = userEvent.setup();
  renderWithTransportYear(
    <GoogleStopLocation
      coordinates={null}
      onSelect={vi.fn()}
      onResolve={vi.fn()}
      onClear={vi.fn()}
    />
  );

  const search = await screen.findByLabelText('Search on Google Maps');
  fireEvent(search, new Event('gmp-error'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Google Maps search is unavailable');

  await user.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getByLabelText('Search on Google Maps')).not.toBe(search));
  expect(provider.loadWidget).toHaveBeenCalledTimes(2);
  expect(search).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
