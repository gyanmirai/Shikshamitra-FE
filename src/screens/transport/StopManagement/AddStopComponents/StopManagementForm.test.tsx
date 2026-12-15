import { useFormik } from 'formik';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import StopInformation from './StopManagementForm';
import { buildStopSaveBody } from '../Components/stop-save-body';
import { stopManagementValidationSchema } from '../Components/StopManagementValidation';
import { getStopManagementInitialValues } from '../Components/StopManagementInitialValuse';

import type { StopGooglePlace } from './google-stop-maps';
import type { IStopData, IStopPayload } from '../Components/type';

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

vi.mock('./google-stop-location', () => ({
  GoogleStopLocation: ({
    existingPlaceId,
    onSelect,
    onResolve,
  }: {
    existingPlaceId?: string;
    onSelect: (place: StopGooglePlace) => void;
    onResolve: (place: StopGooglePlace) => void;
  }) => (
    <>
      <button type="button" onClick={() => onSelect(samplePlace)}>
        Select Lakeview Circle
      </button>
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
      <StopInformation formik={formik} previewLocation />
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
}: {
  stop?: IStopData;
  onSave: (body: ReturnType<typeof buildStopSaveBody>) => void;
}) {
  const formik = useFormik<IStopPayload>({
    initialValues: {
      ...getStopManagementInitialValues('Main Gate Pickup', stop),
      zone: 'West',
      approxKmFromSchool: 3,
    },
    validationSchema: stopManagementValidationSchema,
    onSubmit: (values) => onSave(buildStopSaveBody(values, stop)),
  });
  return (
    <form noValidate onSubmit={formik.handleSubmit}>
      <StopInformation formik={formik} googleLocation={{ existingPlaceId: stop?.googlePlaceId }} />
      <button type="submit">Submit</button>
    </form>
  );
}

it('auto-fills a separate location while saving the school name and edited values', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  renderWithProviders(<GoogleStopForm onSave={save} />);

  await user.click(await screen.findByRole('button', { name: 'Select Lakeview Circle' }));
  expect(screen.getByRole('textbox', { name: /stop name/i })).toHaveValue('Main Gate Pickup');
  expect(screen.getByRole('textbox', { name: 'Latitude' })).toHaveValue('21.1702');
  expect(screen.getByRole('textbox', { name: 'Longitude' })).toHaveValue('72.8311');
  expect(screen.getByRole('textbox', { name: 'Landmark' })).toHaveValue('Lakeview Circle');
  expect(screen.getByRole('textbox', { name: 'PIN code' })).toHaveValue('395007');

  const address = screen.getByRole('textbox', { name: 'Address line 1' });
  expect(address).toHaveValue('Lakeview Circle');
  fireEvent.change(address, { target: { value: 'West gate service lane' } });
  await user.click(screen.getByRole('button', { name: 'Submit' }));

  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const body = save.mock.calls[0][0];
  expect(body).toMatchObject({
    stopName: 'Main Gate Pickup',
    googlePlaceId: 'lakeview-test',
    landmark: '',
    addressLine1: 'West gate service lane',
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
          googlePlaceId: 'lakeview-test',
        } as IStopData
      }
      onSave={save}
    />
  );

  await user.click(await screen.findByRole('button', { name: 'Restore saved location' }));
  expect(screen.getByRole('textbox', { name: 'Latitude' })).toHaveValue('21.1702');
  expect(screen.getByRole('textbox', { name: 'Landmark' })).toHaveValue('Blue gate');
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({ stopName: 'School pickup', landmark: 'Blue gate' });
  expect(save.mock.calls[0][0]).not.toHaveProperty('googlePlaceId');
});
