import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';

import SchoolLocationSettings from './index';

const { suggest, save, getSavedPin, canWrite, push } = vi.hoisted(() => ({
  suggest: vi.fn(),
  save: vi.fn(),
  getSavedPin: vi.fn(),
  canWrite: vi.fn(),
  push: vi.fn(),
}));

vi.mock('react-redux', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-redux')>()),
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { sessionContext: { tenantId: 'tenant-1' } } }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push }),
}));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: canWrite }));
vi.mock('src/redux/transport/school-location-api', () => ({
  useGetSchoolLocationQuery: () => ({
    currentData: {
      address: { schoolName: 'Lakeview School', city: 'Surat', country: 'India' },
      location: getSavedPin(),
    },
  }),
  useSaveSchoolLocationMutation: () => [save],
}));
vi.mock('../../StopManagement/AddStopComponents/google-stop-location', () => ({
  GoogleStopMap: ({
    coordinates,
    disabled,
    onPinChange,
  }: {
    coordinates: { latitude: number; longitude: number };
    disabled?: boolean;
    onPinChange?: (point: { latitude: number; longitude: number }) => void;
  }) => (
    <>
      <output aria-label="Map coordinates">{`${coordinates.latitude}, ${coordinates.longitude}`}</output>
      <button
        type="button"
        disabled={disabled || !onPinChange}
        onClick={() => onPinChange?.({ latitude: 21.11, longitude: 72.22 })}
      >
        Set bus gate pin
      </button>
    </>
  ),
}));
vi.mock('../../StopManagement/AddStopComponents/google-stop-maps', () => ({
  googleStopMapsConfigured: true,
  createGoogleStopSearch: () => suggest,
  loadGoogleStopPlace: async (id: string) => ({ id, label: 'Lakeview School, Surat' }),
}));

const schoolPin = { placeId: 'place-1', latitude: 21.1, longitude: 72.2 };
const resolve = vi.fn(async () => ({ id: schoolPin.placeId, latitude: 21.1, longitude: 72.2 }));

beforeEach(() => {
  vi.clearAllMocks();
  getSavedPin.mockReturnValue(null);
  canWrite.mockReturnValue(true);
  suggest.mockResolvedValue([{ id: 'place-1', label: 'Lakeview School, Surat', resolve }]);
  save.mockImplementation(({ body }) => ({ unwrap: async () => body }));
});

async function selectSavedAddress() {
  const user = userEvent.setup();
  renderWithTransportYear(<SchoolLocationSettings />);
  const submit = screen.getByRole('button', { name: /save school location/i });
  expect(submit).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Use saved address' }));
  await user.click(await screen.findByRole('option', { name: 'Lakeview School, Surat' }));
  return { user, submit };
}

it('saves the pin from a selected address without a map adjustment', async () => {
  const { user, submit } = await selectSavedAddress();
  expect(suggest).toHaveBeenCalledExactlyOnceWith('Lakeview School, Surat, India');
  expect(resolve).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
  expect(submit).toBeEnabled();
  await user.click(submit);
  await waitFor(() =>
    expect(save).toHaveBeenCalledExactlyOnceWith({ tenantId: 'tenant-1', body: schoolPin })
  );
  expect(await screen.findByRole('button', { name: 'Unlock to edit' })).toBeVisible();
  expect(submit).not.toBeInTheDocument();
});

it('returns to transport settings from the header when no changes are pending', async () => {
  const user = userEvent.setup();
  getSavedPin.mockReturnValue(schoolPin);
  renderWithTransportYear(<SchoolLocationSettings />);
  expect(screen.queryByRole('heading', { name: 'Transport Distance' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(push).toHaveBeenCalledExactlyOnceWith('/transport/settings');
});

it('protects unsaved location changes when using the header back button', async () => {
  const { user } = await selectSavedAddress();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(push).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(push).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }));
  expect(push).toHaveBeenCalledExactlyOnceWith('/transport/settings');
});

it('opens saved locations locked and restores the saved pin on discard', async () => {
  const user = userEvent.setup();
  getSavedPin.mockReturnValue(schoolPin);
  suggest.mockResolvedValueOnce([
    { id: schoolPin.placeId, label: 'Lakeview School entrance', resolve },
  ]);
  renderWithTransportYear(<SchoolLocationSettings />);

  expect(screen.getByText('Locked')).toBeVisible();
  expect(await screen.findByText('Lakeview School, Surat')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Set bus gate pin' })).toBeDisabled();
  expect(screen.queryByRole('combobox', { name: /school location/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Unlock to edit' }));

  expect(screen.getByRole('button', { name: /save school location/i })).toHaveTextContent(/^Save$/);
  await user.click(screen.getByRole('button', { name: 'Use saved address' }));
  await user.click(await screen.findByRole('option', { name: 'Lakeview School entrance' }));
  await user.click(screen.getByRole('button', { name: 'Set bus gate pin' }));
  expect(screen.getByLabelText('Map coordinates')).toHaveTextContent('21.11, 72.22');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await user.click(await screen.findByRole('button', { name: 'Discard changes' }));

  expect(screen.getByLabelText('Map coordinates')).toHaveTextContent('21.1, 72.2');
  expect(screen.getByText('Lakeview School, Surat')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Unlock to edit' })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});

it('keeps the saved pin visible to staff without edit permission', async () => {
  getSavedPin.mockReturnValue(schoolPin);
  canWrite.mockReturnValue(false);
  renderWithTransportYear(<SchoolLocationSettings />);

  expect(screen.getByText('Locked')).toBeVisible();
  expect(await screen.findByText('Lakeview School, Surat')).toBeVisible();
  expect(screen.getByLabelText('Map coordinates')).toHaveTextContent('21.1, 72.2');
  expect(screen.queryByRole('button', { name: 'Unlock to edit' })).not.toBeInTheDocument();
});

it('saves the bus gate coordinates after the user adjusts the pin', async () => {
  const { user, submit } = await selectSavedAddress();
  await user.click(await screen.findByRole('button', { name: 'Set bus gate pin' }));
  await user.click(submit);
  await waitFor(() =>
    expect(save).toHaveBeenCalledExactlyOnceWith({
      tenantId: 'tenant-1',
      body: { ...schoolPin, latitude: 21.11, longitude: 72.22 },
    })
  );
});
