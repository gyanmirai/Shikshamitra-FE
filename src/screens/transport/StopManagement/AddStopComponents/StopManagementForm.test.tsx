import { useFormik } from 'formik';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';
import { act, screen, waitFor } from '@testing-library/react';

import StopInformation from './StopManagementForm';
import { buildStopSaveBody } from '../Components/stop-save-body';
import { getStopManagementInitialValues } from '../Components/StopManagementInitialValuse';
import {
  stopManagementValidationSchema,
  googleStopManagementValidationSchema,
} from '../Components/StopManagementValidation';

import type { IStopData, IStopPayload } from '../Components/type';
import type { StopGooglePlace, StopMapCoordinates } from './google-stop-maps';

const samplePlace = vi.hoisted(() => ({
  id: 'lakeview-test',
  label: 'Lakeview Circle, Surat',
  latitude: 21.1702,
  longitude: 72.8311,
  landmark: 'Lakeview Circle',
  addressLine1: 'Lakeview Circle',
  addressLine2: 'Surat, Gujarat',
  pinCode: '395007',
}));

const { getRoadDistance } = vi.hoisted(() => ({ getRoadDistance: vi.fn() }));
const schoolGate = { latitude: 21.1, longitude: 72.8 };

vi.mock('./google-stop-maps', () => ({
  googleStopMapsConfigured: true,
  getGoogleStopRoadDistance: getRoadDistance,
}));

vi.mock('./google-stop-location', () => ({
  GoogleStopLocation: ({
    existingPlaceId,
    coordinates,
    onSelect,
    onResolve,
    error,
    beforePreview,
  }: {
    existingPlaceId?: string;
    coordinates?: StopMapCoordinates | null;
    onSelect: (place: StopGooglePlace) => void;
    onResolve: (place: StopGooglePlace) => void;
    error?: string;
    beforePreview?: React.ReactNode;
  }) => (
    <>
      <button type="button" onClick={() => onSelect(samplePlace)}>
        Select Lakeview Circle
      </button>
      <button
        type="button"
        onClick={() => onSelect({ ...samplePlace, id: 'next-place', latitude: 21.2 })}
      >
        Select another stop
      </button>
      {error && <p>{error}</p>}
      {beforePreview}
      {coordinates && (
        <output aria-label="Map coordinates">{`${coordinates.latitude}, ${coordinates.longitude}`}</output>
      )}
      {existingPlaceId && (
        <button type="button" onClick={() => onResolve({ ...samplePlace, id: existingPlaceId })}>
          Restore saved location
        </button>
      )}
    </>
  ),
}));

function StopForm() {
  const formik = useFormik({
    initialValues: getStopManagementInitialValues(),
    validationSchema: stopManagementValidationSchema,
    onSubmit: () => {},
  });

  return (
    <form noValidate onSubmit={formik.handleSubmit}>
      <StopInformation formik={formik} zones={{ currentData: ['Lake Road'] }} previewLocation />
      <button type="submit">Submit</button>
    </form>
  );
}

it('marks the zone as required and enables map preview only for a valid coordinate pair', async () => {
  const user = userEvent.setup();
  renderWithProviders(<StopForm />);

  expect(screen.getByRole('combobox', { name: /zone \/ area/i })).toHaveAttribute(
    'aria-required',
    'true'
  );
  expect(screen.queryByRole('textbox', { name: /stop amount/i })).not.toBeInTheDocument();
  const preview = screen.getByRole('button', { name: 'Preview on map' });
  expect(preview).toBeDisabled();

  await user.type(screen.getByRole('textbox', { name: 'Latitude' }), '0');
  expect(preview).toBeDisabled();
  await user.type(screen.getByRole('textbox', { name: 'Longitude' }), '181');
  expect(preview).toBeDisabled();

  await user.clear(screen.getByRole('textbox', { name: 'Longitude' }));
  await user.type(screen.getByRole('textbox', { name: 'Longitude' }), '0');
  expect(preview).toBeEnabled();
});

it('reveals an address error on submit and lets the user collapse the section again', async () => {
  const user = userEvent.setup();
  renderWithProviders(<StopForm />);

  const expand = () => screen.getByRole('button', { name: 'Expand Address and Instructions' });
  const collapse = () => screen.getByRole('button', { name: 'Collapse Address and Instructions' });
  expect(expand()).toHaveAttribute('aria-expanded', 'false');

  await user.click(expand());
  await user.type(screen.getByRole('textbox', { name: 'PIN code' }), '123');
  await user.click(collapse());
  expect(expand()).toHaveAttribute('aria-expanded', 'false');

  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(collapse()).toHaveAttribute('aria-expanded', 'true'));
  expect(screen.getByText('Enter a six-digit PIN code')).toBeVisible();

  await user.click(collapse());
  expect(expand()).toHaveAttribute('aria-expanded', 'false');
});

function GoogleStopForm({
  stop,
  onSave,
  initialDistance = 3,
  schoolOrigin,
  onAddZone,
}: {
  stop?: IStopData;
  onSave: (body: ReturnType<typeof buildStopSaveBody>) => void;
  initialDistance?: number | null;
  schoolOrigin?: StopMapCoordinates;
  onAddZone?: () => void;
}) {
  const formik = useFormik<IStopPayload>({
    initialValues: {
      ...getStopManagementInitialValues('Main Gate Pickup', stop),
      zone: 'West',
      approxKmFromSchool: initialDistance,
    },
    validationSchema: googleStopManagementValidationSchema,
    onSubmit: (values) => onSave(buildStopSaveBody(values, stop)),
  });
  return (
    <form noValidate onSubmit={formik.handleSubmit}>
      <StopInformation
        formik={formik}
        zones={{ currentData: onAddZone ? [] : ['Lake Road'] }}
        onAddZone={onAddZone}
        googleLocation={{ existingPlaceId: stop?.googlePlaceId, schoolOrigin }}
      />
      <button type="submit">Submit</button>
    </form>
  );
}

it('offers zone creation inside the empty dropdown and leaves the stop draft intact', async () => {
  const user = userEvent.setup();
  const onAddZone = vi.fn();
  renderWithProviders(<GoogleStopForm onSave={vi.fn()} onAddZone={onAddZone} />);

  expect(screen.queryByRole('option', { name: 'Add zone / area' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('combobox', { name: /zone \/ area/i }));
  await user.click(screen.getByRole('option', { name: 'Add zone / area' }));
  expect(onAddZone).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox', { name: /stop name/i })).toHaveValue('Main Gate Pickup');
});

it('fills the road distance and offers the replacement after a manual edit', async () => {
  const user = userEvent.setup();
  getRoadDistance.mockResolvedValueOnce(4.8).mockResolvedValueOnce(6.7);
  renderWithProviders(
    <GoogleStopForm onSave={vi.fn()} initialDistance={null} schoolOrigin={schoolGate} />
  );

  await user.click(await screen.findByRole('button', { name: 'Select Lakeview Circle' }));
  const distance = screen.getByRole('textbox', { name: /distance from school/i });
  expect(distance.closest('section')).toHaveTextContent('Stop Location');
  await waitFor(() => expect(distance).toHaveValue('4.8'));
  expect(getRoadDistance).toHaveBeenCalledWith(
    schoolGate,
    expect.objectContaining({ latitude: samplePlace.latitude, longitude: samplePlace.longitude })
  );
  await user.clear(distance);
  await user.type(distance, '5.1');
  await user.click(screen.getByRole('button', { name: 'Select another stop' }));
  const replace = await screen.findByRole('button', { name: /use new distance/i });
  expect(distance).toHaveValue('5.1');
  await user.click(replace);
  expect(distance).toHaveValue('6.7');
});

it('ignores an earlier route response and accepts manual distance if routing fails', async () => {
  const user = userEvent.setup();
  let resolveEarlier: (distance: number) => void = () => {};
  const earlier = new Promise<number>((resolve) => {
    resolveEarlier = resolve;
  });
  getRoadDistance.mockReturnValueOnce(earlier).mockRejectedValueOnce(new Error('No route'));
  renderWithProviders(
    <GoogleStopForm onSave={vi.fn()} initialDistance={null} schoolOrigin={schoolGate} />
  );

  await user.click(await screen.findByRole('button', { name: 'Select Lakeview Circle' }));
  await user.click(screen.getByRole('button', { name: 'Select another stop' }));
  expect(
    await screen.findByText('Could not calculate the road distance. Enter it manually.')
  ).toBeVisible();
  const distance = screen.getByRole('textbox', { name: /distance from school/i });
  expect(distance).toHaveValue('');
  await user.type(distance, '2.5');
  await act(async () => resolveEarlier(4.8));
  expect(distance).toHaveValue('2.5');
});

it('uses configured zones and keeps the existing zone available when editing an old stop', async () => {
  const user = userEvent.setup();
  renderWithProviders(<GoogleStopForm onSave={vi.fn()} />);
  await user.click(screen.getByRole('combobox', { name: /zone \/ area/i }));
  expect(screen.getByRole('option', { name: 'Lake Road' })).toBeVisible();
  expect(screen.getByRole('option', { name: 'West' })).toBeVisible();
  expect(screen.queryByRole('option', { name: 'North' })).not.toBeInTheDocument();
});

it('requires a place selection when there is no saved location', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  renderWithProviders(<GoogleStopForm onSave={save} />);

  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Select a location from Google Maps.')).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'Select Lakeview Circle' }));
  expect(screen.queryByText('Select a location from Google Maps.')).not.toBeInTheDocument();
});

it('auto-fills read-only details while saving the independent school name', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  renderWithProviders(<GoogleStopForm onSave={save} />);

  const expandMap = screen.getByRole('button', { name: 'Expand map' });
  expect(expandMap).toBeDisabled();
  await user.click(await screen.findByRole('button', { name: 'Select Lakeview Circle' }));
  await user.click(expandMap);
  const reduceMap = screen.getByRole('button', { name: 'Reduce map' });
  expect(reduceMap).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('textbox', { name: /stop name/i })).toHaveValue('Main Gate Pickup');
  expect(screen.queryByRole('textbox', { name: /latitude|longitude/i })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Map coordinates')).toHaveTextContent('21.1702, 72.8311');
  expect(screen.getByRole('textbox', { name: 'Landmark' })).toHaveValue('Lakeview Circle');
  expect(screen.getByRole('textbox', { name: 'PIN code' })).toHaveValue('395007');

  const address = screen.getByRole('textbox', { name: 'Address line 1' });
  expect(address).toHaveValue('Lakeview Circle');
  const readonlyLabels = [
    'Landmark',
    'PIN code',
    'Address line 1',
    'Address line 2',
    'Stop instructions',
  ];
  readonlyLabels.forEach((label) => {
    expect(screen.getByRole('textbox', { name: label })).toHaveAttribute('readonly');
  });
  expect(screen.getByRole('textbox', { name: /stop name/i })).not.toHaveAttribute('readonly');
  await user.click(reduceMap);
  expect(expandMap).toHaveAttribute('aria-expanded', 'false');
  expect(address).toHaveValue('Lakeview Circle');
  await user.type(address, 'West gate service lane');
  expect(address).toHaveValue('Lakeview Circle');
  await user.click(screen.getByRole('button', { name: 'Submit' }));

  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const body = save.mock.calls[0][0];
  expect(body).toMatchObject({
    stopName: 'Main Gate Pickup',
    googlePlaceId: 'lakeview-test',
    landmark: '',
    addressLine1: null,
    addressLine2: null,
    pinCode: null,
    approxKmFromSchool: 3,
  });
  expect(body).not.toHaveProperty('latitude');
  expect(body).not.toHaveProperty('longitude');
});

it('rehydrates an Edit Stop location without replacing saved school details', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  renderWithProviders(
    <GoogleStopForm
      stop={
        {
          id: 'test-stop',
          stopName: 'School pickup',
          landmark: 'Blue gate',
          pincode: '1234',
          description: 'Use the side entrance.',
          googlePlaceId: 'lakeview-test',
        } as IStopData
      }
      onSave={save}
    />
  );

  await user.click(await screen.findByRole('button', { name: 'Restore saved location' }));
  expect(screen.queryByRole('textbox', { name: /latitude|longitude/i })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Map coordinates')).toHaveTextContent('21.1702, 72.8311');
  expect(screen.getByRole('textbox', { name: 'Landmark' })).toHaveValue('Blue gate');
  expect(screen.getByRole('textbox', { name: 'PIN code' })).toHaveValue('1234');
  expect(screen.getByRole('textbox', { name: 'Stop instructions' })).toHaveValue(
    'Use the side entrance.'
  );
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({
    stopName: 'School pickup',
    landmark: 'Blue gate',
    pinCode: '1234',
    description: 'Use the side entrance.',
  });
  expect(save.mock.calls[0][0]).not.toHaveProperty('googlePlaceId');
});

it('can save an existing manually located stop without selecting a Google place', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  renderWithProviders(
    <GoogleStopForm
      stop={
        {
          id: 'manual-stop',
          stopName: 'School pickup',
          landmark: 'Blue gate',
          latitude: 21.17,
          longitude: 72.83,
        } as IStopData
      }
      onSave={save}
    />
  );

  expect(screen.queryByRole('textbox', { name: /latitude|longitude/i })).not.toBeInTheDocument();
  expect(await screen.findByLabelText('Map coordinates')).toHaveTextContent('21.17, 72.83');
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({ stopName: 'School pickup', landmark: 'Blue gate' });
  expect(save.mock.calls[0][0]).not.toHaveProperty('googlePlaceId');
  expect(save.mock.calls[0][0]).not.toHaveProperty('latitude');
  expect(save.mock.calls[0][0]).not.toHaveProperty('longitude');
});
