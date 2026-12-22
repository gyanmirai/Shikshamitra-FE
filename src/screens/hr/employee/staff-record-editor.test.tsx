import type { ReactNode } from 'react';

import { renderWithProviders } from 'src/test/test-utils';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import EmployeeInformation from './information';

const profile = vi.hoisted(() => ({
  tab: 'familyInformation',
  save: vi.fn(),
  submit: vi.fn(),
  error: vi.fn(),
  failed: false,
  retry: vi.fn(),
  additional: { bplCardNo: 'Old' },
  personal: {
    id: 'staff',
    firstName: 'Alex',
    lastName: 'Teacher',
    shortName: '',
    email: 'alex@example.test',
    mobileNo: '9876543210',
    dob: '1989-04-11',
    doj: '2020-08-12',
    gender: 1,
    familyCaste: 'Test',
    casteType: 1,
    religion: 1,
    maritalStatus: 1,
    department: 'Science',
    roleId: 'teacher',
    isTeaching: true,
    address1: 'Building One',
    address2: 'Test Road',
    state: { name: 'Gujarat', isoCode: 'GJ' },
    city: 'Surat',
    pinCode: '395001',
  },
  family: { fatherDetails: { name: 'Alex' }, motherDetails: { name: 'Blair' } },
  work: [{ mediumStageName: 'School', designation: 'Teacher', startDate: '2020-01-01' }],
}));

vi.mock('src/hooks/use-search-param', () => ({
  useCustomSearchParams: () => ({
    getAllParams: () => ({ infoTab: profile.tab }),
    setParam: vi.fn(),
  }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, options }: { type: string; options?: { skip?: boolean } }) => {
    if (type === 'mutation')
      return [
        (request: unknown) => {
          profile.submit(request);
          return { unwrap: profile.save };
        },
      ];
    if (options?.skip) return {};
    if (profile.failed) return { isError: true, refetch: profile.retry };
    const data =
      profile.tab === 'familyInformation'
        ? profile.family
        : profile.tab === 'workExperience'
          ? profile.work
          : profile.tab === 'personalInformation'
            ? profile.personal
            : profile.additional;
    return { data, currentData: data };
  },
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: profile.error, success: vi.fn() },
}));
vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('./employee-form', async () => ({
  ...(await import('./employee-form-initial-values')),
  ...(await import('./personal-info-initial-values')),
}));
vi.mock('src/components/upload', () => ({
  UploadAvatar: ({ disabled }: { disabled: boolean }) => (
    <input type="file" aria-label="Staff photo" disabled={disabled} />
  ),
}));
vi.mock('./employee-form-fields/RenderRole', () => ({ RenderRole: () => null }));
vi.mock('./employee-form-fields/RenderShift', () => ({ default: () => null }));
vi.mock('./employee-form-fields/PayrollFields', () => ({ PayrollFields: [] }));
vi.mock('./employee-form-fields/AssignReportingManager', () => ({ AssignReportingManager: [] }));

vi.mock('./employee-form-fields/AcademicPermissionFields', () => ({
  AcademicPermissionFields: [],
}));
vi.mock('./employee-account-email-action', () => ({ default: () => null }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('staff profile edits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profile.family = { fatherDetails: { name: 'Alex' }, motherDetails: { name: 'Blair' } };
    profile.failed = false;
    profile.tab = 'familyInformation';
  });

  function openPersonalDetails() {
    profile.tab = 'personalInformation';
    return renderWithProviders(
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <EmployeeInformation editData={{ id: 'staff' }} />
      </LocalizationProvider>
    );
  }

  it('does not persist cancelled personal details with an address change', async () => {
    openPersonalDetails();
    const firstName = await screen.findByDisplayValue('Alex');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[0]);
    expect(screen.getByLabelText('Staff photo')).toBeDisabled();
    fireEvent.change(firstName, { target: { value: 'Discarded' } });
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[4]);
    fireEvent.change(screen.getByDisplayValue('Building One'), { target: { value: 'Building Two' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.save).toHaveBeenCalledOnce());
    expect(profile.submit.mock.calls[0][0].body).toMatchObject({
      firstName: 'Alex',
      address1: 'Building Two',
    });
    expect(firstName).toHaveValue('Alex');
  });

  it('saves one personal card and leaves the other draft cancellable', async () => {
    openPersonalDetails();
    const firstName = await screen.findByDisplayValue('Alex');
    const address = screen.getByDisplayValue('Building One');
    const edits = screen.getAllByLabelText('Edit staff information');
    fireEvent.click(edits[0]);
    fireEvent.click(edits[4]);
    fireEvent.change(firstName, { target: { value: 'New' } });
    fireEvent.change(address, { target: { value: 'Draft' } });
    fireEvent.click(screen.getAllByLabelText('Save staff information')[0]);
    await waitFor(() => expect(profile.save).toHaveBeenCalledOnce());
    expect(profile.submit.mock.calls[0][0].body).toMatchObject({
      firstName: 'New',
      address1: 'Building One',
    });
    expect(address).toHaveValue('Draft');
    fireEvent.click(await screen.findByLabelText('Cancel staff information changes'));
    expect(firstName).toHaveValue('New');
    expect(address).toHaveValue('Building One');
  });

  it('retains a rejected personal change until cancelled and blocks implicit tab saves', async () => {
    profile.save.mockRejectedValueOnce(new Error('offline'));
    openPersonalDetails();
    const department = await screen.findByDisplayValue('Science');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[3]);
    fireEvent.change(department, { target: { value: 'Art' } });
    fireEvent.submit(department.closest('form')!);
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.error).toHaveBeenCalledOnce());
    expect(profile.submit).toHaveBeenCalledOnce();
    expect(profile.submit.mock.calls[0][0].body.department).toBe('Art');
    expect(department).toBeEnabled();
    expect(department).toHaveValue('Art');
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    expect(department).toHaveValue('Science');
  });

  it('saves only the selected family member and keeps the other draft cancellable', async () => {
    renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    const father = await screen.findByDisplayValue('Alex');
    const mother = screen.getByDisplayValue('Blair');
    const edits = screen.getAllByLabelText('Edit staff information');
    fireEvent.click(edits[0]);
    fireEvent.click(edits[1]);
    fireEvent.change(father, { target: { value: 'Andrew' } });
    fireEvent.change(mother, { target: { value: 'Draft' } });
    fireEvent.click(screen.getAllByLabelText('Save staff information')[0]);
    await waitFor(() => expect(profile.save).toHaveBeenCalledOnce());
    expect(profile.submit.mock.calls[0][0].body).toMatchObject({
      fatherDetails: { name: 'Andrew', country: null },
      motherDetails: { name: 'Blair', country: null },
    });
    expect(mother).toHaveValue('Draft');
    fireEvent.click(await screen.findByLabelText('Cancel staff information changes'));
    expect(mother).toHaveValue('Blair');
    expect(father).toHaveValue('Andrew');
  });

  it('cancels just the selected family section', async () => {
    renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    const father = await screen.findByDisplayValue('Alex');
    const mother = screen.getByDisplayValue('Blair');
    const [editFather, editMother] = screen.getAllByLabelText('Edit staff information');
    fireEvent.click(editFather);
    fireEvent.click(editMother);
    await waitFor(() => expect(mother).toBeEnabled());
    fireEvent.change(father, { target: { value: 'Andrew' } });
    fireEvent.change(mother, { target: { value: "Betty D'Souza" } });
    const cancel = await screen.findAllByLabelText('Cancel staff information changes');
    fireEvent.click(cancel[0]);
    expect(father).toHaveValue('Alex');
    expect(mother).toHaveValue("Betty D'Souza");
  });

  it('keeps a failed save editable and cancels back to persisted work history', async () => {
    profile.tab = 'workExperience';
    profile.save.mockRejectedValueOnce(new Error('offline'));
    renderWithProviders(
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <EmployeeInformation editData={{ id: 'staff' }} />
      </LocalizationProvider>
    );
    const organization = await screen.findByDisplayValue('School');
    expect(document.querySelector('[formhelpertextprops], [inputlabelprops]')).toBeNull();
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(organization, { target: { value: "St. Mary's Academy" } });
    fireEvent.click(await screen.findByLabelText('Save staff information'));
    await waitFor(() => expect(profile.error).toHaveBeenCalled());
    expect(organization).toBeEnabled();
    expect(organization).toHaveValue("St. Mary's Academy");
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    expect(organization).toHaveValue('School');
  });

  it('locks work edits and submits exactly once on the first Save while the request is pending', async () => {
    profile.tab = 'workExperience';
    let finish!: () => void;
    profile.save.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    renderWithProviders(
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <EmployeeInformation editData={{ id: 'staff' }} />
      </LocalizationProvider>
    );
    const organization = await screen.findByDisplayValue('School');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(organization, { target: { value: 'New School' } });
    const save = await screen.findByLabelText('Save staff information');
    fireEvent.click(save);
    await waitFor(() => expect(profile.save).toHaveBeenCalledOnce());
    expect(save).toBeDisabled();
    expect(organization).toBeDisabled();
    expect(screen.getByLabelText('Cancel staff information changes')).toBeDisabled();
    fireEvent.click(save);
    finish();
    await screen.findByLabelText('Edit staff information');
    expect(profile.save).toHaveBeenCalledOnce();
    expect(organization).toHaveValue('New School');
  });

  it('blocks an oversized second language before saving and accepts the limit', async () => {
    profile.tab = 'additionalFields';
    renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    await screen.findByDisplayValue('Old');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    const input = screen.getByLabelText('Second Language');
    fireEvent.change(input, { target: { value: 'x'.repeat(51) } });
    fireEvent.click(await screen.findByLabelText('Save staff information'));
    expect(await screen.findByText('Second language must be at most 50 characters.')).toBeVisible();
    expect(profile.save).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'x'.repeat(50) } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.save).toHaveBeenCalledOnce());
  });

  it('keeps rejected additional details editable and restores the loaded value on cancel', async () => {
    profile.tab = 'additionalFields';
    profile.save.mockRejectedValueOnce(new Error('offline'));
    renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    const card = await screen.findByDisplayValue('Old');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(card, { target: { value: 'New' } });
    fireEvent.click(await screen.findByLabelText('Save staff information'));
    await waitFor(() => expect(profile.error).toHaveBeenCalled());
    expect(card).toBeEnabled();
    expect(card).toHaveValue('New');
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    expect(card).toHaveValue('Old');
  });

  it('never edits a blank replacement after a failed profile read', async () => {
    profile.failed = true;
    renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    expect(screen.queryByLabelText('Edit staff information')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(profile.retry).toHaveBeenCalledOnce();
  });

  it('discards the previous employee draft when switching records', async () => {
    const { rerender } = renderWithProviders(<EmployeeInformation editData={{ id: 'staff' }} />);
    const father = await screen.findByDisplayValue('Alex');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[0]);
    fireEvent.change(father, { target: { value: 'Private draft' } });
    profile.family = { ...profile.family, fatherDetails: { name: 'Charlie' } };
    rerender(<EmployeeInformation editData={{ id: 'other' }} />);
    expect(screen.queryByDisplayValue('Private draft')).not.toBeInTheDocument();
    expect(await screen.findByDisplayValue('Charlie')).toBeDisabled();
  });
});
