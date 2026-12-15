import { StrictMode } from 'react';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';

import { GoogleStopLocation } from './google-stop-location';

import type { StopGooglePlace } from './google-stop-maps';

const provider = vi.hoisted(() => ({
  lookup: vi.fn(),
  createSearch: vi.fn(),
  resolve: vi.fn(),
}));

vi.mock('./google-stop-maps', () => ({
  googleStopMapsConfigured: true,
  createGoogleStopSearch: provider.createSearch,
  loadGoogleStopPlace: provider.resolve,
}));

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
  provider.createSearch.mockResolvedValue(provider.lookup);
});

it('only gets place details after a suggestion is selected and clears it explicitly', async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const clear = vi.fn();
  const getDetails = vi.fn().mockResolvedValue(library);
  provider.lookup.mockResolvedValue([{ id: library.id, label: library.label, getDetails }]);

  renderWithProviders(
    <GoogleStopLocation coordinates={null} onSelect={select} onResolve={vi.fn()} onClear={clear} />
  );

  await user.type(screen.getByRole('combobox', { name: 'Search on Google Maps' }), 'City Library');
  await screen.findByRole('option', { name: library.label });
  expect(getDetails).not.toHaveBeenCalled();
  await user.keyboard('{ArrowDown}{Enter}');
  await waitFor(() => expect(select).toHaveBeenCalledWith(library));
  expect(getDetails).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole('button', { name: 'Clear Google Maps location' }));
  expect(clear).toHaveBeenCalledTimes(1);
});

it('resolves the saved Place ID for Edit Stop without selecting a fresh place', async () => {
  const resolved = vi.fn();
  const selected = vi.fn();
  provider.resolve.mockResolvedValue(library);

  renderWithProviders(
    <StrictMode>
      <GoogleStopLocation
        existingPlaceId={library.id}
        coordinates={null}
        onSelect={selected}
        onResolve={resolved}
        onClear={vi.fn()}
      />
    </StrictMode>
  );

  await waitFor(() => expect(resolved).toHaveBeenCalledWith(library));
  expect(provider.resolve).toHaveBeenCalledTimes(1);
  expect(provider.resolve).toHaveBeenCalledWith(library.id);
  expect(screen.getByRole('combobox', { name: 'Search on Google Maps' })).toHaveValue(
    library.label
  );
  expect(selected).not.toHaveBeenCalled();
});
