import type { Dayjs } from 'dayjs';
import type { FormikProps } from 'formik';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import dayjs from 'dayjs';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { act, within, screen, waitFor, fireEvent } from '@testing-library/react';

import { VehicleStatusType } from '../Components/type';
import { RegisterVehicleDrawer } from './register-vehicle-drawer';

import type { IVehicleData, IVehiclePayload } from '../Components/type';

const {
  addVehicle,
  updateVehicle,
  uploadDocument,
  saveCompliance,
  findProviders,
  vehicleTypes,
  fuelTypes,
  toastError,
  seatLayoutOptions,
  saveSeatLayout,
} = vi.hoisted(() => ({
  addVehicle: vi.fn(),
  updateVehicle: vi.fn(),
  uploadDocument: vi.fn(),
  saveCompliance: vi.fn(),
  findProviders: vi.fn(),
  vehicleTypes: vi.fn(),
  fuelTypes: vi.fn(),
  toastError: vi.fn(),
  seatLayoutOptions: vi.fn(),
  saveSeatLayout: vi.fn(),
}));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: toastError },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: Dayjs | null;
    onChange: (date: Dayjs | null) => void;
  }) => (
    <input
      aria-label={label}
      type="date"
      value={value?.format('YYYY-MM-DD') ?? ''}
      onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)}
    />
  ),
}));
vi.mock('src/redux/transport/vehicle-management/vehicle-management-api', () => ({
  useAddVehicleMutation: () => [addVehicle, { isLoading: false }],
  useUpdateVehicleMutation: () => [updateVehicle, {}],
  useUploadVehicleDocumentMutation: () => [uploadDocument, {}],
  useUpdateVehicleDocumentMutation: () => [vi.fn(), {}],
  useGetVehicleDocumentsQuery: () => ({ currentData: [documentType] }),
  useLazyDownloadVehicleDocumentQuery: () => [vi.fn(), {}],
  useUpdateVehicleMaintenanceMutation: () => [saveCompliance, {}],
  useLazyGetVehicleTransportProvidersQuery: () => [findProviders],
}));
vi.mock('src/redux/transport/vehicle-management/vehicleDocumentDataApi', () => ({
  useGetvehicleTypeOptionsQuery: vehicleTypes,
  useGetfuelTypeOptionsQuery: fuelTypes,
}));
vi.mock('src/redux/transport/seat-layout-api', () => ({
  useGetSeatLayoutOptionsQuery: seatLayoutOptions,
  useSaveSeatLayoutMutation: () => [saveSeatLayout, { isLoading: false }],
}));

const savedVehicle = { id: 'vehicle-1', registrationNo: 'GJ 05 XX 0123' };
const documentType: VehicleDocument = {
  id: '',
  requiredDocumentId: 'insurance',
  name: 'Insurance copy',
  status: 'Pending',
};
const theme = createTheme(defaultSettings);

vi.mock('./VehicleMaintenanceStep', () => ({
  default: ({
    formik,
  }: {
    formik: Pick<FormikProps<IVehiclePayload>, 'values' | 'handleChange'>;
  }) => (
    <input
      name="policyNo"
      aria-label="Policy number"
      value={formik.values.policyNo}
      onChange={formik.handleChange}
    />
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  addVehicle.mockImplementation(({ body }) => ({
    unwrap: () => Promise.resolve({ ...body, ...savedVehicle }),
  }));
  updateVehicle.mockImplementation(({ body }) => ({
    unwrap: () => Promise.resolve({ ...body, ...savedVehicle }),
  }));
  uploadDocument.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        ...documentType,
        id: 'insurance-1',
        fileName: 'insurance.pdf',
        status: 'Uploaded',
      }),
  });
  saveCompliance.mockReturnValue({ unwrap: () => Promise.resolve() });
  findProviders.mockReturnValue({
    unwrap: () =>
      Promise.resolve({ items: [{ id: 'provider-1', name: 'Patel Transport' }], totalCount: 1 }),
  });
  vehicleTypes.mockReturnValue({ currentData: [{ value: 'bus-id', label: 'Bus' }] });
  fuelTypes.mockReturnValue({ currentData: [{ value: 'diesel-id', label: 'Diesel' }] });
  seatLayoutOptions.mockReturnValue({ currentData: [], isFetching: false, isError: false });
});

function openRegistration(
  editVehicle?: IVehicleData,
  canCreateSeatLayout = false,
  initialStep: 0 | 1 | 2 = 0
) {
  const onClose = vi.fn();

  renderWithTransportYear(
    <ThemeProvider theme={theme}>
      <RegisterVehicleDrawer
        academicYearId="year-1"
        schoolName="Greenfield School"
        editVehicle={editVehicle}
        canCreateSeatLayout={canCreateSeatLayout}
        initialStep={initialStep}
        onClose={onClose}
      />
    </ThemeProvider>
  );
  return { onClose };
}

function selectValue(label: RegExp, value: string) {
  fireEvent.mouseDown(screen.getByLabelText(label, { selector: '[role="combobox"]' }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: value }));
}

function fillRequiredDetails(ownership = 'School-owned') {
  fireEvent.change(screen.getByLabelText(/registration no/i), {
    target: { value: 'gj 05 xx 0123' },
  });
  fireEvent.change(screen.getByLabelText(/vehicle no/i), {
    target: { value: 'v-027' },
  });
  selectValue(/vehicle type/i, 'Bus');
  selectValue(/fuel type/i, 'Diesel');
  fireEvent.change(screen.getByLabelText(/seating capacity/i), {
    target: { value: '40' },
  });
  selectValue(/ownership type/i, ownership);
}

it('creates a capacity-matched seat layout in registration and selects the saved template', async () => {
  const definition = {
    rows: 8,
    leftSeats: 2,
    rightSeats: 2,
    numbering: 'RowLetter',
    driverPosition: 'Right',
    doorPosition: 'Left',
    lastRowSeats: 5,
    overrides: [],
  };
  saveSeatLayout.mockImplementation(({ body }) => ({
    unwrap: async () => ({
      ...body,
      id: 'new-layout',
      vehicleTypeName: 'Bus',
      concurrencyStamp: 'created-version',
    }),
  }));
  openRegistration(undefined, true);
  fillRequiredDetails();
  fireEvent.change(screen.getByLabelText(/seating capacity/i), { target: { value: '33' } });
  fireEvent.click(screen.getByRole('button', { name: /create seat layout/i }));
  expect(screen.getByRole('button', { name: 'Save & next' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: /layout name/i })).toBeVisible();
  expect(screen.getByText('33 physical seats')).toBeVisible();
  expect(screen.getByRole('combobox', { name: /seat type/i })).toHaveTextContent('Student seat');
  fireEvent.change(screen.getByRole('spinbutton', { name: /^rows/i }), {
    target: { value: '9' },
  });
  expect(screen.getByRole('button', { name: 'Save & select' })).toBeDisabled();
  fireEvent.change(screen.getByRole('spinbutton', { name: /^rows/i }), {
    target: { value: '8' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /layout name/i }), {
    target: { value: 'Bus - 33 Seats' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & select' }));
  await waitFor(() =>
    expect(saveSeatLayout).toHaveBeenCalledWith({
      academicYearId: 'year-1',
      body: { name: 'Bus - 33 Seats', vehicleTypeId: 'bus-id', definition, isActive: true },
    })
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save & next' })).toBeEnabled());
  expect(screen.getByRole('combobox', { name: /seat layout/i })).toHaveTextContent(
    'Bus - 33 Seats'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(addVehicle).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({
        seatingCapacity: 33,
        seatLayout: {
          templateId: 'new-layout',
          templateConcurrencyStamp: 'created-version',
          definition,
        },
      }),
    })
  );
});

it('allows vehicle registration without granting the create seat layout permission', () => {
  openRegistration();
  fillRequiredDetails();
  expect(screen.queryByRole('button', { name: /create seat layout/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save & next' })).toBeEnabled();
});

it('keeps the vehicle draft and lets staff correct a duplicate layout name or cancel creation', async () => {
  saveSeatLayout.mockReturnValueOnce({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Duplicate name'), {
          status: 400,
          data: { errorCode: 'TR:Setting:030012', detail: 'Duplicate name' },
        })
      ),
  });
  openRegistration(undefined, true);
  fillRequiredDetails();
  fireEvent.click(screen.getByRole('button', { name: /create seat layout/i }));
  fireEvent.change(screen.getByRole('textbox', { name: /layout name/i }), {
    target: { value: 'Existing layout' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & select' }));
  expect(await screen.findByText('Seat layout name already exists.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: /layout name/i })).toHaveValue('Existing layout');
  expect(screen.getByRole('button', { name: 'Save & next' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel layout creation' }));
  expect(screen.queryByRole('textbox', { name: /layout name/i })).not.toBeInTheDocument();
  expect(screen.getByLabelText(/registration no/i)).toHaveValue('GJ 05 XX 0123');
  expect(screen.getByRole('button', { name: 'Save & next' })).toBeEnabled();
  expect(addVehicle).not.toHaveBeenCalled();
});

it('registers a school-owned vehicle with additional details collapsed and school read-only', async () => {
  openRegistration();
  expect(screen.getByRole('button', { name: 'Expand Additional Details' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  fillRequiredDetails();

  const school = screen.getByRole('textbox', { name: 'School' });
  expect(school).toHaveValue('Greenfield School');
  expect(school).toHaveAttribute('readonly');
  expect(screen.queryByRole('combobox', { name: /transport provider/i })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));

  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(addVehicle).toHaveBeenCalledWith({
    academicYearId: 'year-1',
    body: {
      registrationNo: 'GJ 05 XX 0123',
      vehicleNo: 'V-027',
      vehicleTypeId: 'bus-id',
      fuelTypeId: 'diesel-id',
      seatingCapacity: 40,
      ownershipType: 'SchoolOwned',
      isAc: false,
    },
  });
  expect(findProviders).not.toHaveBeenCalled();
});

it('registers a vehicle with a selected full-width last row layout', async () => {
  const definition = {
    rows: 10,
    leftSeats: 2,
    rightSeats: 2,
    numbering: 'RowLetter',
    driverPosition: 'Right',
    doorPosition: 'Left',
    lastRowSeats: 5,
    overrides: [],
  };
  seatLayoutOptions.mockReturnValue({
    currentData: [
      {
        id: 'layout-1',
        name: 'School Bus 41',
        vehicleTypeId: 'bus-id',
        definition,
        isActive: true,
        concurrencyStamp: 'layout-version',
      },
    ],
  });
  addVehicle.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        ...savedVehicle,
        seatLayout: {
          id: 'vehicle-layout-1',
          templateId: 'layout-1',
          templateName: 'School Bus 41',
          vehicleTypeId: 'bus-id',
          version: 1,
          definition,
        },
      }),
  });
  openRegistration();
  fillRequiredDetails();
  selectValue(/seat layout/i, 'School Bus 41 · 41 seats');
  expect(screen.getByText('41 physical seats')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  expect(addVehicle).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/seating capacity/i), { target: { value: '41' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(addVehicle).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({
        seatingCapacity: 41,
        seatLayout: expect.objectContaining({
          templateId: 'layout-1',
          templateConcurrencyStamp: 'layout-version',
          definition,
        }),
      }),
    })
  );
});

it('requires a provider for third-party vehicles and can select an existing one', async () => {
  openRegistration();
  fillRequiredDetails('Third-party vehicle');
  expect(screen.queryByRole('textbox', { name: 'School' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  expect(await screen.findByText('Transport provider is required.')).toBeInTheDocument();
  expect(addVehicle).not.toHaveBeenCalled();

  const picker = screen.getByRole('combobox', { name: /transport provider/i });
  await waitFor(() => expect(picker).toHaveFocus(), { timeout: 5000 });
  fireEvent.change(picker, { target: { value: 'Patel' } });
  await waitFor(
    () =>
      expect(findProviders).toHaveBeenCalledWith(
        {
          academicYearId: 'year-1',
          search: 'Patel',
          pageNumber: 1,
          pageSize: 20,
        },
        true
      ),
    { timeout: 5000 }
  );
  fireEvent.click(await screen.findByText('Patel Transport', { selector: '[role="option"]' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));

  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(addVehicle.mock.calls[0][0].body).toMatchObject({
    ownershipType: 'ThirdParty',
    transportProviderName: 'Patel Transport',
  });
});

it('submits a new provider and retains separate vehicle identifiers and owner information', async () => {
  openRegistration();
  fillRequiredDetails('Third-party vehicle');
  fireEvent.click(screen.getByRole('button', { name: 'Enter a new provider' }));
  fireEvent.change(screen.getByRole('textbox', { name: /transport provider/i }), {
    target: { value: '  Jain Travels  ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Expand Additional Details' }));
  fireEvent.change(screen.getByRole('textbox', { name: /school assigned no/i }), {
    target: { value: 'BUS-09' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /registered owner name/i }), {
    target: { value: 'Deepa Jain' },
  });
  selectValue(/air conditioning/i, 'AC');
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));

  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(addVehicle.mock.calls[0][0].body).toMatchObject({
    transportProviderName: 'Jain Travels',
    registrationNo: 'GJ 05 XX 0123',
    vehicleNo: 'V-027',
    schoolAssignedNo: 'BUS-09',
    registeredOwnerName: 'Deepa Jain',
    isAc: true,
  });
});

it('shows a duplicate registration inline and lets the user keep the draft after Cancel', async () => {
  const { onClose } = openRegistration();
  addVehicle.mockReturnValue({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Conflict'), {
          status: 409,
          data: { error: { code: 'TR:Vehicle:040001' } },
        })
      ),
  });
  fillRequiredDetails();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));

  expect(
    await screen.findByText('This registration number is already in use.')
  ).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Vehicle Documents' })).not.toBeInTheDocument();
  const cancel = screen.getByRole('button', { name: 'Cancel' });
  await waitFor(() => expect(cancel).toBeEnabled());
  await act(async () => fireEvent.click(cancel));
  fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: /registration no/i })).toHaveValue('GJ 05 XX 0123');
});

it('shows setup failures with retry and blocks submission while no active choices are available', () => {
  const retry = vi.fn();
  vehicleTypes.mockReturnValue({ isError: true, refetch: retry });
  fuelTypes.mockReturnValue({ currentData: [] });
  openRegistration();

  expect(screen.getByText('Could not load vehicle types.')).toBeInTheDocument();
  expect(screen.getByText('No active fuel types are available.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save & next' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledOnce();
});

it('keeps the drawer locked while a single registration is in flight', async () => {
  const { onClose } = openRegistration();
  let finishSave: (vehicle: typeof savedVehicle) => void = () => {};
  const pendingSave = new Promise<typeof savedVehicle>((resolve) => {
    finishSave = resolve;
  });
  addVehicle.mockReturnValue({ unwrap: () => pendingSave });
  fillRequiredDetails();

  const submit = screen.getByRole('button', { name: 'Save & next' });
  const form = submit.closest('form') as HTMLFormElement;
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(addVehicle).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole('button', { name: 'Close Register Vehicle' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => finishSave(savedVehicle));
  expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
});

it('opens Additional Details for server validation and keeps the field error after unrelated edits', async () => {
  openRegistration();
  addVehicle.mockReturnValue({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Validation failed'), {
          status: 400,
          data: {
            errors: {
              'input.RegisteredOwnerName': ['Enter the owner name shown on the registration.'],
            },
          },
        })
      ),
  });
  fillRequiredDetails();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));

  expect(
    await screen.findByRole('button', { name: 'Collapse Additional Details' })
  ).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Enter the owner name shown on the registration.')).toBeInTheDocument();
  await act(async () => {
    fireEvent.change(screen.getByRole('textbox', { name: /vehicle no/i }), {
      target: { value: 'V-028' },
    });
  });
  expect(screen.getByText('Enter the owner name shown on the registration.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Vehicle Documents' })).not.toBeInTheDocument();
});

it('creates once, supports returning through the stepper, and closes only on Finish', async () => {
  const { onClose } = openRegistration();
  fillRequiredDetails();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  await screen.findByRole('heading', { name: 'Vehicle Documents' });
  expect(screen.getByRole('button', { name: 'Step 3: Compliance' })).toBeDisabled();
  const detailsStep = screen.getByRole('button', { name: 'Step 1: Vehicle Details' });
  expect(detailsStep).toBeEnabled();
  fireEvent.click(detailsStep);
  expect(screen.getByLabelText(/vehicle no/i)).toHaveValue('V-027');
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  await screen.findByRole('heading', { name: 'Vehicle Documents' });
  expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByRole('textbox', { name: 'Policy number' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Step 4/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(addVehicle).toHaveBeenCalledOnce();
  expect(updateVehicle).not.toHaveBeenCalled();
  expect(uploadDocument).not.toHaveBeenCalled();
  expect(saveCompliance).not.toHaveBeenCalled();
});

it('uploads on Apply, retries with the selected file, and advances without uploading again', async () => {
  const { onClose } = openRegistration();
  uploadDocument.mockImplementationOnce(() => ({
    unwrap: () => Promise.reject(Object.assign(new Error('Unavailable'), { status: 503 })),
  }));
  fillRequiredDetails();
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  await screen.findByRole('heading', { name: 'Vehicle Documents' });

  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  fireEvent.change(screen.getByLabelText(/vehicle no/i), { target: { value: 'V-028' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save & next' }));
  await screen.findByRole('heading', { name: 'Vehicle Documents' });
  expect(updateVehicle).toHaveBeenCalledWith(
    expect.objectContaining({
      vehicleId: savedVehicle.id,
      body: expect.objectContaining({ vehicleNo: 'V-028' }),
    })
  );

  fireEvent.click(
    screen.getByRole('button', { name: /^(Select document for|Upload) Insurance copy$/i })
  );
  const file = new File(['test'], 'insurance.pdf', { type: 'application/pdf' });
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
  expect(uploadDocument).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(toastError).toHaveBeenCalledExactlyOnceWith({
      message: 'Could not save this document. Try again.',
    })
  );
  expect(screen.getByText(file.name, { exact: true })).toBeVisible();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
  );
  expect(uploadDocument).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const policy = await screen.findByRole('textbox', { name: 'Policy number' });
  expect(
    uploadDocument.mock.calls.map(([args]) => [args.vehicleId, args.body.get('requiredDocumentId')])
  ).toEqual([
    [savedVehicle.id, 'insurance'],
    [savedVehicle.id, 'insurance'],
  ]);

  fireEvent.change(policy, { target: { value: 'POL-123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(saveCompliance).toHaveBeenCalledWith(
    expect.objectContaining({
      vehicleId: savedVehicle.id,
      body: expect.objectContaining({ policyNo: 'POL-123' }),
    })
  );

  expect(addVehicle).toHaveBeenCalledOnce();
});

it('can jump between edit steps and saves validated details before jumping forward', async () => {
  const { onClose } = openRegistration({
    ...savedVehicle,
    vehicleNo: 'BUS-01',
    vehicleTypeId: 'bus-id',
    vehicleType: 'Bus',
    fuelTypeId: 'diesel-id',
    seatingCapacity: 30,
    status: VehicleStatusType.Active,
    model: '',
    yearOfManufacture: '',
    vehicleColor: '',
  });
  const detailsStep = screen.getByRole('button', { name: 'Step 1: Vehicle Details' });
  const documentsStep = screen.getByRole('button', { name: 'Step 2: Documents' });
  const complianceStep = screen.getByRole('button', { name: 'Step 3: Compliance' });
  fireEvent.click(complianceStep);
  expect(await screen.findByLabelText('Policy number')).toBeVisible();
  expect(updateVehicle).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Policy number'), { target: { value: 'POL-123' } });
  fireEvent.click(documentsStep);
  expect(screen.getByRole('heading', { name: 'Vehicle Documents' })).toBeVisible();
  fireEvent.click(detailsStep);
  fireEvent.change(screen.getByLabelText(/vehicle no/i), { target: { value: '' } });
  fireEvent.click(complianceStep);
  expect(await screen.findByText('Vehicle No. is required.')).toBeVisible();
  expect(updateVehicle).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText(/vehicle no/i), { target: { value: 'BUS-02' } });
  fireEvent.click(complianceStep);
  expect(await screen.findByLabelText('Policy number')).toHaveValue('POL-123');
  expect(updateVehicle).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      vehicleId: savedVehicle.id,
      body: expect.objectContaining({ vehicleNo: 'BUS-02' }),
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(saveCompliance).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ body: expect.objectContaining({ policyNo: 'POL-123' }) })
  );
});

it('saves compliance when opened directly from a dashboard task', async () => {
  const { onClose } = openRegistration(
    {
      ...savedVehicle,
      vehicleNo: 'BUS-01',
      vehicleTypeId: 'bus-id',
      vehicleType: 'Bus',
      fuelTypeId: 'diesel-id',
      seatingCapacity: 30,
      status: VehicleStatusType.Active,
      model: '',
      yearOfManufacture: '',
      vehicleColor: '',
    },
    false,
    2
  );
  fireEvent.change(screen.getByLabelText('Policy number'), { target: { value: 'POL-DASHBOARD' } });
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(updateVehicle).not.toHaveBeenCalled();
  expect(saveCompliance).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      vehicleId: savedVehicle.id,
      body: expect.objectContaining({ policyNo: 'POL-DASHBOARD' }),
    })
  );
});
