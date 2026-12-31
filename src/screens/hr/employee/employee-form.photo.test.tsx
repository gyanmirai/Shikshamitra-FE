import dayjs from 'dayjs';
import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import EmployeeForm from './employee-form';

const mocks = vi.hoisted(() => ({ create: vi.fn(), values: {} as Record<string, unknown> }));

vi.mock('react-redux', () => ({
  useSelector: (selector: any) =>
    selector({ globalState: { currentYear: { id: 'year' } }, confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: any) => (type === 'mutation' ? [mocks.create] : {}),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('./employee-form-fields', () => ({ allFields: [] }));
vi.mock('./employee-form-slider', () => ({ FormSlider: () => null }));
vi.mock('src/screens/hr/setup/hr-setup-coordinator', () => ({
  HrSetupCoordinator: () => <button type="button">Check HR setup</button>,
}));
vi.mock('./payroll-profile-workspace', () => ({ PayrollProfileWorkspace: () => null }));
vi.mock('./payroll-edit-details', () => ({ PayrollEditDetails: () => null }));
vi.mock('src/components/custom-stepper', async () => {
  const { useFormik } = await import('formik');
  return {
    CustomStepperWithFormik: ({ initialValues, validationSchema, handleNext, activeStep, renderItem, steps, finalButtonLabel }: any) => {
      const last = activeStep === steps.length - 1;
      const formik = useFormik({
        initialValues: { ...initialValues, ...mocks.values },
        validationSchema,
        onSubmit: (values): void => {
          handleNext(last, values, formik, vi.fn());
        },
      });
      return (
        <form onSubmit={formik.handleSubmit}>
          <output data-testid="step">{activeStep}</output>
          <output data-testid="photo-pending">{String(!!formik.values.photoFile)}</output>
          <output data-testid="errors">{JSON.stringify(formik.errors)}</output>
          {renderItem({ activeStep, formik })}
          <button type="submit">{last ? finalButtonLabel : 'Save & Next'}</button>
        </form>
      );
    },
  };
});

it('preserves personal information and exposes setup recovery for a confirmed invalid shift', async () => {
  mocks.create.mockReturnValueOnce({
    unwrap: async () => {
      throw Object.assign(new Error('Invalid work shift'), {
        status: 400,
        data: { errorCode: 'HR:WorkShift:030001' },
      });
    },
  });
  render(<EmployeeForm handleClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
  await waitFor(() => expect(screen.getByText(/Select an active work shift for this school/)).toBeVisible());
  expect(screen.getByRole('button', { name: 'Check HR setup' })).toBeVisible();
  expect(screen.getByTestId('step')).toHaveTextContent('0');
  fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
  await waitFor(() => expect(screen.getByTestId('step')).toHaveTextContent('1'));
  expect(mocks.create).toHaveBeenCalledTimes(2);
  const data = (call: number) => JSON.parse(mocks.create.mock.calls[call][0].body.get('Data'));
  expect(data(1)).toEqual(data(0));
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockReturnValue({ unwrap: async () => ({ id: 'staff', userId: 'user' }) });
  mocks.values = {
    photo: '',
    firstName: 'Synthetic',
    lastName: 'Staff',
    dob: dayjs('1990-01-01'),
    familyCast: 'Synthetic',
    castType: '0',
    gender: '0',
    religion: '0',
    maritalStatus: '0',
    adharNo: '900123456789',
    panNo: 'ABCDE1234F',
    mobileNo: '9876543210',
    email: 'synthetic@example.invalid',
    dateOfJoining: dayjs('2026-04-01'),
    employeeGroup: '0',
    role: 'role',
    addressLine1: 'Synthetic building',
    addressLine2: 'Synthetic locality',
    country: { name: 'India', isoCode: 'IN' },
    state: { name: 'Gujarat', isoCode: 'GJ' },
    city: { name: 'Ahmedabad' },
    pincode: '380001',
    shift: 'shift',
    shiftEffectiveFrom: '2026-04-01',
  };
});

it('finishes Add-only creation after personal information without an Edit-only family write', async () => {
  const onCreated = vi.fn();
  render(<EmployeeForm createOnly onCreated={onCreated} handleClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Save & Next|Add Staff/ }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ id: 'staff', name: 'Synthetic Staff' }));
  expect(screen.getByTestId('step')).toHaveTextContent('0');
  expect(screen.getByRole('button', { name: 'Add Staff' })).toBeVisible();
  expect(mocks.create).toHaveBeenCalledTimes(1);
});

const previousEmployment = { id: 'old', name: 'Synthetic Staff', lastWorkingDay: '2026-03-31' };

it('links a new inactive period once without editing the previous profile', async () => {
  const onCreated = vi.fn();
  render(<EmployeeForm previousEmployment={previousEmployment} createOnly onCreated={onCreated} handleClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Rehire Staff' }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ id: 'staff', name: 'Synthetic Staff' }));
  expect(mocks.create).toHaveBeenCalledTimes(1);
  const data = JSON.parse(mocks.create.mock.calls[0][0].body.get('Data'));
  expect(data.previousEmploymentId).toBe('old');
  expect(data).not.toHaveProperty('employeeId');
});

it.each(['2026-03-31', '2026-03-30', dayjs().add(5, 'day').format('YYYY-MM-DD')])(
  'blocks a rehire outside the new employment window on %s',
  async (date) => {
    mocks.values.dateOfJoining = dayjs(date);
    render(<EmployeeForm previousEmployment={previousEmployment} createOnly handleClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rehire Staff' }));
    await waitFor(() => expect(screen.getByTestId('errors')).toHaveTextContent('after 2026-03-31'));
    expect(mocks.create).not.toHaveBeenCalled();
  }
);

it.each([false, true])('creates directory staff with photo selected: %s', async (withPhoto) => {
  const photo = new File(['synthetic image'], 'profile.png', { type: 'image/png' });
  if (withPhoto) {
    mocks.values.photo = 'data:image/png;base64,c3ludGhldGlj';
    mocks.values.photoFile = photo;
  }
  render(<EmployeeForm handleClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
  await waitFor(() => expect(screen.getByTestId('step')).toHaveTextContent('1'));
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('photo-pending')).toHaveTextContent('false');
  const body = mocks.create.mock.calls[0][0].body as FormData;
  expect(JSON.parse(body.get('Data') as string)).not.toHaveProperty('previousEmploymentId');
  expect(body.has('ProfilePicture')).toBe(withPhoto);
  if (withPhoto) {
    const uploadedPhoto = body.get('ProfilePicture') as File;
    expect(uploadedPhoto.name).toBe(photo.name);
    expect(await uploadedPhoto.text()).toBe(await photo.text());
  }
  expect(JSON.parse(body.get('Data') as string)).toMatchObject({
    firstName: 'Synthetic',
    email: 'synthetic@example.invalid',
    adharNo: '900123456789',
    panNo: 'ABCDE1234F',
    initialWorkShiftAssignment: {
      workShiftId: 'shift',
      effectiveFrom: '2026-04-01',
    },
  });
});

it.each([
  [
    'photo',
    `data:image/png;base64,${'a'.repeat(4 * 1024 * 1024 + 8)}`,
    'Choose a photo of 3 MB or less',
  ],
  ['firstName', '   ', 'First name is required'],
  ['lastName', 'A'.repeat(257), 'Last name must be 256 characters or fewer'],
  ['mobileNo', '12345', 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9'],
  ['dob', 'Invalid Date', 'Enter a valid date of birth'],
  ['dateOfJoining', 'Invalid Date', 'Enter a valid date of joining'],
  ['adharNo', '', 'Aadhaar number is required'],
  ['panNo', '', 'PAN number is required'],
])('still rejects invalid %s during directory creation', async (field, value, message) => {
  mocks.values[field] = value;
  render(<EmployeeForm handleClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
  await waitFor(() => expect(screen.getByTestId('errors')).toHaveTextContent(message));
  expect(mocks.create).not.toHaveBeenCalled();
  expect(screen.getByTestId('step')).toHaveTextContent('0');
});
