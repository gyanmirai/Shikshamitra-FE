import type { Dayjs } from 'dayjs';
import type { StaffOption } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import dayjs from 'dayjs';
import { it, vi, expect, beforeEach } from 'vitest';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import DriverConductorForm from './DriverConductorForm';
import { getDriverConductorInitialValues } from './DriverManagementInitialValues';

import type { IDriverConductor } from './type';

const requests = vi.hoisted(() => ({
  search: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
  refetch: vi.fn(),
  documentsScope: vi.fn(),
}));

const employee = { id: 'employee-1', label: 'Arjun Patel (STF-128)', value: 'employee-1' };
const documents = [
  {
    documentTypeId: 'proof',
    documentId: 'hr-proof',
    name: 'Identity proof',
    status: 'OnFile',
    isRequired: true,
    allowedExtensions: ['pdf'],
    maxFileSizeBytes: 5 * 1024 * 1024,
  },
  {
    documentTypeId: 'licence',
    name: 'Driving licence copy',
    status: 'Missing',
    isRequired: true,
    allowedExtensions: ['pdf'],
    maxFileSizeBytes: 5 * 1024 * 1024,
  },
];

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    label,
    onChange,
    value,
    minDate,
    slotProps,
  }: {
    label: string;
    onChange: (date: Dayjs) => void;
    value: Dayjs | null;
    minDate?: Dayjs;
    slotProps?: { textField?: { helperText?: string } };
  }) => (
    <>
      <input
        type="date"
        aria-label={label}
        min={minDate?.format('YYYY-MM-DD')}
        value={value?.format('YYYY-MM-DD') ?? ''}
        onChange={(event) => onChange(dayjs(event.target.value))}
      />
      {slotProps?.textField?.helperText && <span>{slotProps.textField.helperText}</span>}
    </>
  ),
}));
vi.mock('src/components/paginated-search-select', () => ({
  PaginatedSearchSelect: ({
    disabled,
    onChange,
    fetchOptions,
  }: {
    disabled?: boolean;
    onChange: (event: React.MouseEvent, option: StaffOption) => void;
    fetchOptions: (query: string, page: number) => Promise<{ data: StaffOption[] }>;
  }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={async (event) => {
        const results = await fetchOptions('Arjun', 2);
        if (results.data[0]) onChange(event, results.data[0]);
      }}
    >
      Choose Arjun
    </button>
  ),
}));
vi.mock('src/components/custom-upload', () => ({
  default: ({ onChange }: { onChange: (file?: File) => void }) => (
    <input
      type="file"
      aria-label="Select staff document"
      onChange={(event) => onChange(event.target.files?.[0])}
    />
  ),
}));
vi.mock('src/redux/transport/vehicle-management/driver-conductor-api', () => ({
  useLazyGetTransportStaffEmployeeOptionsQuery: () => [requests.search],
  useAddDriverConductorMutation: () => [requests.create],
  useUpdateDriverConductorMutation: () => [requests.update],
  useUploadTransportStaffEmployeeDocumentMutation: () => [requests.upload],
  useGetTransportStaffEmployeeDocumentsQuery: (scope: unknown) => {
    requests.documentsScope(scope);
    return {
      currentData:
        typeof scope === 'symbol'
          ? undefined
          : { documents, canUpload: true, canPreview: false, schoolDate: '2026-12-15' },
      refetch: requests.refetch,
    };
  },
}));

const editData: IDriverConductor = {
  id: 'staff-1',
  avatarUrl: '',
  employeeId: 'STF-128',
  employeeGuid: 'employee-1',
  role: 'Driver',
  name: 'Arjun Patel',
  licenceExpiry: '04-06-2027',
  licenceExpiryDate: '2027-06-04T00:00:00Z',
  experience: '',
  phoneNo: '',
  status: 'Active',
};

const directoryStaff: IDriverConductor = {
  ...editData,
  id: 'employee-1',
  isDirectoryOnly: true,
  licenceExpiry: '',
  licenceExpiryDate: undefined,
};

beforeEach(() => {
  vi.resetAllMocks();
  requests.search.mockReturnValue({ unwrap: async () => ({ data: [employee], hasMore: false }) });
  requests.create.mockReturnValue({ unwrap: async () => ({ id: 'staff-1' }) });
  requests.update.mockReturnValue({ unwrap: async () => ({ id: 'staff-1' }) });
});

it('uses the saved licence date without interpreting day-first display text as month-first', () => {
  expect(getDriverConductorInitialValues(editData).licenceExpiry?.format('YYYY-MM-DD')).toBe(
    '2027-06-04'
  );
  expect(
    getDriverConductorInitialValues({
      ...editData,
      licenceExpiryDate: undefined,
    }).licenceExpiry?.format('YYYY-MM-DD')
  ).toBe('2027-06-04');
});

it('saves an existing conductor with missing documents and skips driver-only fields', async () => {
  const onClose = vi.fn();
  renderWithTransportYear(
    <DriverConductorForm onClose={onClose} editData={{ ...editData, role: 'Conductor' }} />
  );
  expect(screen.queryByLabelText('Licence number')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Licence expiry')).not.toBeInTheDocument();
  expect(screen.getByText('Pending')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(requests.update).toHaveBeenCalledWith(
    expect.objectContaining({
      staffId: 'staff-1',
      body: expect.objectContaining({ employeeId: 'employee-1', role: 1 }),
    })
  );
  expect(requests.upload).not.toHaveBeenCalled();
});

it('clears the employee and documents when the role changes and searches within the new role', async () => {
  renderWithTransportYear(<DriverConductorForm onClose={vi.fn()} editData={editData} />);

  const role = screen.getByRole('combobox', { name: /role/i });
  const chooseEmployee = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Choose Arjun' }));
  chooseEmployee();
  await screen.findByText('Uploaded');
  expect(requests.search).toHaveBeenLastCalledWith(expect.objectContaining({ role: 0 }), true);
  expect(requests.documentsScope).toHaveBeenLastCalledWith(
    expect.objectContaining({ staffId: editData.id })
  );
  fireEvent.change(screen.getByLabelText(/Licence number/), { target: { value: 'DL-128' } });

  fireEvent.mouseDown(role);
  fireEvent.click(await screen.findByRole('option', { name: 'Conductor' }));

  await waitFor(() => expect(screen.queryByText('Uploaded')).not.toBeInTheDocument());
  expect(screen.queryByLabelText(/Licence number/)).not.toBeInTheDocument();
  expect(requests.documentsScope).toHaveBeenLastCalledWith(expect.any(Symbol));
  requests.search.mockReturnValue({
    unwrap: async () => ({
      data: [{ id: 'conductor-1', label: 'Conductor', value: 'conductor-1' }],
    }),
  });
  chooseEmployee();
  await screen.findByText('Uploaded');
  expect(requests.search).toHaveBeenLastCalledWith(expect.objectContaining({ role: 1 }), true);
  expect(requests.documentsScope).toHaveBeenLastCalledWith(
    expect.objectContaining({ employeeId: 'conductor-1', role: 1 })
  );
});

it('blocks a manually entered expiry before the school date', async () => {
  renderWithTransportYear(<DriverConductorForm onClose={vi.fn()} editData={directoryStaff} />);
  await screen.findByText('Uploaded');
  fireEvent.change(screen.getByLabelText(/Licence number/), { target: { value: 'DL-128' } });
  const expiry = screen.getByLabelText('Licence expiry');
  expect(expiry).toHaveAttribute('min', '2026-12-15');
  fireEvent.change(expiry, { target: { value: '2026-12-14' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(await screen.findByText('Select today or a future licence expiry date.')).toBeVisible();
  expect(requests.create).not.toHaveBeenCalled();
});

it('lets staff edit notes on an existing driver whose licence has expired', async () => {
  const onClose = vi.fn();
  renderWithTransportYear(
    <DriverConductorForm
      onClose={onClose}
      editData={{ ...editData, licenceNo: 'DL-128', licenceExpiryDate: '2026-12-14T00:00:00Z' }}
    />
  );

  fireEvent.change(screen.getByLabelText('Remarks'), { target: { value: 'Renewal pending' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(requests.update).toHaveBeenCalledWith(
    expect.objectContaining({ body: expect.objectContaining({ remarks: 'Renewal pending' }) })
  );
});

it('shows a duplicate licence response on the licence field and keeps the drawer open', async () => {
  const onClose = vi.fn();
  requests.create.mockReturnValue({
    unwrap: async () => {
      throw Object.assign(new Error('Licence already used'), {
        status: 400,
        data: { errorCode: 'TR:Staff:050009' },
      });
    },
  });
  renderWithTransportYear(<DriverConductorForm onClose={onClose} editData={directoryStaff} />);
  await screen.findByText('Uploaded');
  fireEvent.change(screen.getByLabelText(/Licence number/), { target: { value: 'DL-128' } });
  fireEvent.change(screen.getByLabelText('Licence expiry'), { target: { value: '2026-12-15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(
    await screen.findByText('This licence number is already used by another driver.')
  ).toBeVisible();
  expect(screen.getByLabelText(/Licence number/)).toHaveValue('DL-128');
  expect(onClose).not.toHaveBeenCalled();
});

it('uploads only the missing file and retries with the saved staff ID after an upload fails', async () => {
  const onClose = vi.fn();
  const file = new File(['pdf data'], 'licence.pdf', { type: 'application/pdf' });
  requests.upload
    .mockReturnValueOnce({
      unwrap: async () => {
        throw new Error('Upload failed');
      },
    })
    .mockReturnValueOnce({ unwrap: async () => ({ documents }) });
  renderWithTransportYear(<DriverConductorForm onClose={onClose} editData={directoryStaff} />);

  await screen.findByText('Uploaded');
  expect(screen.getByRole('button', { name: 'Choose Arjun' })).toBeDisabled();
  expect(requests.search).not.toHaveBeenCalled();
  expect(requests.documentsScope).toHaveBeenLastCalledWith({
    academicYearId: 'year-1',
    employeeId: 'employee-1',
    role: 0,
    staffId: undefined,
  });
  expect(screen.getAllByLabelText('Select staff document')).toHaveLength(1);
  fireEvent.change(screen.getByLabelText(/Licence number/), { target: { value: 'DL-SAMPLE-128' } });
  fireEvent.change(screen.getByLabelText('Licence expiry'), { target: { value: '2027-06-04' } });
  fireEvent.change(screen.getByLabelText('Select staff document'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  const retry = await screen.findByRole('button', { name: 'Retry upload' });
  await waitFor(() => expect(retry).toBeEnabled());
  expect(requests.documentsScope).toHaveBeenLastCalledWith({
    academicYearId: 'year-1',
    staffId: 'staff-1',
  });
  expect(onClose).not.toHaveBeenCalled();
  expect(requests.create).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({ licenseExpiryDate: '2027-06-04T00:00:00Z' }),
    })
  );
  fireEvent.click(retry);

  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(requests.create).toHaveBeenCalledTimes(1);
  expect(requests.update).not.toHaveBeenCalled();
  expect(requests.upload.mock.calls).toEqual([
    [{ academicYearId: 'year-1', staffId: 'staff-1', documentTypeId: 'licence', file }],
    [{ academicYearId: 'year-1', staffId: 'staff-1', documentTypeId: 'licence', file }],
  ]);
});
