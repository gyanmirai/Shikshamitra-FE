import type { ReactNode, ReactElement } from 'react';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { createTestStore } from 'src/test/test-utils';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { useGetBasicInformationQuery } from 'src/redux/hr/employeeApi';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import EmployeeInformation from './information';

const profile = vi.hoisted(() => ({
  readPhoto: vi.fn(),
  revision: 'source',
  tab: 'familyInformation',
  save: vi.fn(),
  submit: vi.fn(),
  error: vi.fn(),
  failed: false,
  retry: vi.fn(),
  additional: { bplCardNo: 'Old' },
  manager: {
    reportingManager: { id: 'existing', fullName: 'Current', kind: 'TenantAdministrator' },
    items: [
      { id: 'new', fullName: 'Other', kind: 'TenantAdministrator' },
      { id: 'staff', fullName: 'Self', kind: 'Employee' },
    ],
  },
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
  default: ({
    type,
    options,
    currentQueryAndMutation,
  }: {
    type: string;
    options?: { skip?: boolean };
    currentQueryAndMutation: unknown;
  }) => {
    if (type === 'mutation')
      return [
        (request: unknown) => {
          profile.submit(request);
          return { unwrap: profile.save };
        },
      ];
    if (options?.skip) return {};
    if (profile.failed) return { isError: true, refetch: profile.retry };
    if (currentQueryAndMutation === useGetBasicInformationQuery) {
      return { data: profile.personal, currentData: profile.personal };
    }
    if (profile.tab === 'assignReportingManager') {
      return { data: profile.manager, currentData: profile.manager };
    }
    const data =
      profile.tab === 'familyInformation'
        ? { ...profile.family, revision: profile.revision }
        : profile.tab === 'workExperience'
          ? { items: profile.work, revision: profile.revision }
          : profile.tab === 'personalInformation'
            ? profile.personal
            : profile.additional;
    return { data, currentData: data, refetch: () => ({ unwrap: async () => data }) };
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
vi.mock('src/utils/file-to-base64', () => ({ fileToBase64: profile.readPhoto }));
vi.mock('src/components/upload', () => ({
  UploadAvatar: ({
    disabled,
    onDrop,
    value,
    helperText,
  }: {
    disabled: boolean;
    onDrop: (files: File[]) => Promise<void>;
    value: string;
    helperText?: string;
  }) => (
    <>
      <input
        type="file"
        aria-label="Staff photo"
        disabled={disabled}
        data-preview={value}
        onChange={(event) => onDrop(Array.from(event.target.files ?? []))}
      />
      {helperText}
    </>
  ),
}));
vi.mock('./employee-form-fields/RenderRole', () => ({ RenderRole: () => null }));
vi.mock('./employee-form-fields/RenderShift', () => ({ default: () => null }));
vi.mock('./employee-form-fields/PayrollFields', () => ({ PayrollFields: [] }));

vi.mock('./employee-form-fields/AcademicPermissionFields', () => ({
  AcademicPermissionFields: [],
}));
vi.mock('./employee-account-email-action', () => ({ default: () => null }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function renderWithProviders(ui: ReactElement, grants = ['Edit']) {
  const state = {
    ...createTestStore().getState(),
    auth: {
      permissions: grants.map((action) => ({
        name: `HR.Employee.EmployeeList.${action}`,
        isGranted: true,
      })),
    },
  };
  const store = configureStore({ reducer: () => state });
  return render(ui, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });
}

describe('staff profile edits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profile.family = { fatherDetails: { name: 'Alex' }, motherDetails: { name: 'Blair' } };
    profile.failed = false;
    profile.revision = 'source';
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

  async function editPhoto() {
    openPersonalDetails();
    await screen.findByDisplayValue('Alex');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[0]);
    return screen.getByLabelText('Staff photo');
  }

  it('discards a photo that finishes loading after cancel', async () => {
    const input = await editPhoto();
    let finish!: (data: string) => void;
    profile.readPhoto.mockReturnValueOnce(
      new Promise<string>((resolve) => {
        finish = resolve;
      })
    );
    fireEvent.change(input, { target: { files: [new File(['old'], 'old.png')] } });
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    await act(async () => finish('data:image/png;base64,b2xk'));
    expect(input).toHaveAttribute('data-preview', '');
  });

  it('blocks saving while reading a photo and allows another selection after a read failure', async () => {
    const input = await editPhoto();
    let fail!: () => void;
    profile.readPhoto.mockReturnValueOnce(
      new Promise<string>((_, reject) => {
        fail = reject;
      })
    );
    fireEvent.change(input, { target: { files: [new File(['unreadable'], 'broken.png')] } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    expect(await screen.findByText('Wait for the photo to finish loading.')).toBeVisible();
    expect(profile.submit).not.toHaveBeenCalled();
    await act(async () => fail());
    expect(await screen.findByText('Could not read the photo. Choose another file.')).toBeVisible();
    expect(input).toBeEnabled();
  });

  it('keeps only the last selected photo and saves the matching file', async () => {
    const input = await editPhoto();
    let finish!: (data: string) => void;
    profile.readPhoto.mockReturnValueOnce(
      new Promise<string>((resolve) => {
        finish = resolve;
      })
    );
    profile.readPhoto.mockResolvedValueOnce('data:image/png;base64,bmV3');
    fireEvent.change(input, { target: { files: [new File(['old'], 'old.png')] } });
    fireEvent.change(input, { target: { files: [new File(['new'], 'new.png')] } });
    await act(async () => finish('data:image/png;base64,b2xk'));
    expect(input).toHaveAttribute('data-preview', 'data:image/png;base64,bmV3');
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    const body = profile.submit.mock.calls[0][0].body as FormData;
    expect((body.get('ProfilePicture') as File).name).toBe('new.png');
    expect(body.get('Data')).not.toContain('base64');
  });

  it('does not persist cancelled personal details with an address change', async () => {
    openPersonalDetails();
    const firstName = await screen.findByDisplayValue('Alex');
    expect(screen.getByLabelText('Staff photo')).toBeDisabled();
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[0]);
    expect(screen.getByLabelText('Staff photo')).toBeEnabled();
    fireEvent.change(firstName, { target: { value: 'Discarded' } });
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[4]);
    fireEvent.change(screen.getByDisplayValue('Building One'), {
      target: { value: 'Building Two' },
    });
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

  function visitTab(tab: string) {
    profile.tab = tab;
    return (
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <EmployeeInformation editData={{ id: 'staff' }} />
      </LocalizationProvider>
    );
  }

  it.each([
    { tab: 'personalInformation', field: 'Building One', grants: [] },
    { tab: 'familyInformation', field: 'Alex', grants: ['View'] },
    { tab: 'additionalFields', field: 'Old', grants: ['View', 'Add'] },
    { tab: 'workExperience', field: 'Teacher', grants: ['View'] },
  ])(
    'keeps $tab readable without an Edit grant and blocks implicit submit',
    async ({ tab, field, grants }) => {
      renderWithProviders(visitTab(tab), grants);
      const input = await screen.findByDisplayValue(field);
      expect(screen.queryByLabelText('Edit staff information')).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.submit(input.closest('form')!);
      });
      expect(profile.submit).not.toHaveBeenCalled();
    }
  );

  it.each([
    { tab: 'additionalFields', field: 'Old' },
    { tab: 'workExperience', field: 'Teacher' },
    { tab: 'assignReportingManager', field: 'Current (Tenant administrator)' },
  ])('requires an explicit card save for a reopened $tab draft', async ({ tab, field }) => {
    const view = renderWithProviders(visitTab(tab));
    const input = await screen.findByDisplayValue(field);
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    if (tab === 'assignReportingManager') {
      fireEvent.mouseDown(input);
      fireEvent.click(await screen.findByRole('option', { name: 'Other (Tenant administrator)' }));
    } else {
      fireEvent.change(input, { target: { value: 'Other' } });
    }
    view.rerender(visitTab('familyInformation'));
    await screen.findByDisplayValue('Alex');
    view.rerender(visitTab(tab));
    const reopened = await screen.findByDisplayValue(/^Other/);
    await act(async () => {
      fireEvent.submit(reopened.closest('form')!);
    });
    expect(profile.submit).not.toHaveBeenCalled();
  });

  async function draftFather() {
    const father = await screen.findByDisplayValue('Alex');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[0]);
    fireEvent.change(father, { target: { value: 'Private draft' } });
  }

  it.each(['familyInformation', 'workExperience'])(
    'requires a visible revision to edit %s',
    async (tab) => {
      profile.revision = '';
      renderWithProviders(visitTab(tab));
      expect(await screen.findByRole('button', { name: 'Retry' })).toBeVisible();
      expect(screen.queryByDisplayValue('Alex')).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue('Teacher')).not.toBeInTheDocument();
      expect(profile.submit).not.toHaveBeenCalled();
    }
  );

  it('copies the saved staff address instead of a private personal draft', async () => {
    const view = renderWithProviders(visitTab('personalInformation'));
    const address = await screen.findByDisplayValue('Building One');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[4]);
    fireEvent.change(address, { target: { value: 'Private address' } });
    view.rerender(visitTab('familyInformation'));
    await draftFather();
    await act(async () => {
      fireEvent.click(screen.getAllByLabelText('Same as Staff Address')[0]);
    });
    expect(screen.getByDisplayValue('Building One')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Private address')).not.toBeInTheDocument();
  });

  it('retains a private draft across a first visit to another tab', async () => {
    const view = renderWithProviders(visitTab('familyInformation'));
    await draftFather();
    view.rerender(visitTab('additionalFields'));
    await screen.findByDisplayValue('Old');
    view.rerender(visitTab('familyInformation'));
    expect(await screen.findByDisplayValue('Private draft')).toBeInTheDocument();
  });

  it('never promotes a different tab draft into a later family request', async () => {
    const view = renderWithProviders(visitTab('additionalFields'));
    await screen.findByDisplayValue('Old');
    view.rerender(visitTab('familyInformation'));
    await draftFather();
    view.rerender(visitTab('additionalFields'));
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(screen.getByLabelText('Second Language'), { target: { value: 'Hindi' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    profile.revision = 'background';
    view.rerender(visitTab('familyInformation'));
    const mother = await screen.findByDisplayValue('Blair');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[1]);
    fireEvent.change(mother, { target: { value: 'Saved' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledTimes(2));
    expect(profile.submit.mock.calls[1][0].body.fatherDetails.name).toBe('Alex');
    expect(profile.submit.mock.calls[1][0].revision).toBe('source');
    expect(screen.getByDisplayValue('Private draft')).toBeInTheDocument();
  });

  it('keeps a late family acknowledgement separate from a newer additional details draft', async () => {
    const view = renderWithProviders(visitTab('familyInformation'));
    let finish!: () => void;
    profile.save.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ revision: 'accepted' });
        })
    );
    await draftFather();
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    view.rerender(visitTab('additionalFields'));
    const card = await screen.findByDisplayValue('Old');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(card, { target: { value: 'Separate draft' } });
    await act(async () => finish());
    expect(card).toHaveValue('Separate draft');
    view.rerender(visitTab('familyInformation'));
    const mother = await screen.findByDisplayValue('Blair');
    fireEvent.click(screen.getAllByLabelText('Edit staff information')[1]);
    fireEvent.change(mother, { target: { value: 'Saved' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledTimes(2));
    expect(profile.submit.mock.calls[1][0].revision).toBe('accepted');
    expect(profile.submit.mock.calls[1][0].body.fatherDetails.name).toBe('Private draft');
  });

  it.each([412, 428])(
    'preserves a family conflict until explicit reload after %s',
    async (status) => {
      const view = renderWithProviders(visitTab('familyInformation'));
      profile.save.mockRejectedValueOnce({ status });
      await draftFather();
      fireEvent.click(screen.getByLabelText('Save staff information'));
      await screen.findByText(/copy your changes before reloading/i);
      profile.revision = 'latest';
      profile.family = { ...profile.family, fatherDetails: { name: 'Updated' } };
      view.rerender(visitTab('familyInformation'));
      expect(screen.getByDisplayValue('Private draft')).toBeEnabled();
      fireEvent.click(screen.getByText('Discard draft and reload'));
      expect(await screen.findByDisplayValue('Updated')).toBeInTheDocument();
      expect(screen.queryByText(/copy your changes before reloading/i)).not.toBeInTheDocument();
      expect(profile.submit).toHaveBeenCalledOnce();
    }
  );

  it('uses the acknowledged work revision on the next save while protecting unsaved family fields', async () => {
    const view = renderWithProviders(visitTab('familyInformation'));
    await draftFather();
    profile.save.mockResolvedValueOnce({ revision: 'work-accepted' });
    view.rerender(visitTab('workExperience'));
    const organization = await screen.findByDisplayValue('School');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(organization, { target: { value: 'First School' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    expect(profile.submit.mock.calls[0][0].revision).toBe('source');
    profile.save.mockRejectedValueOnce({ status: 412 });
    fireEvent.click(await screen.findByLabelText('Edit staff information'));
    fireEvent.change(organization, { target: { value: 'Second School' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await screen.findByText(/copy your changes before reloading/i);
    expect(profile.submit.mock.calls[1][0].revision).toBe('work-accepted');
    expect(organization).toHaveValue('Second School');
    view.rerender(visitTab('familyInformation'));
    expect(await screen.findByDisplayValue('Private draft')).toBeInTheDocument();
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

  it('keeps manager and additional drafts independent and excludes the staff member from manager options', async () => {
    profile.tab = 'assignReportingManager';
    const editor = () => <EmployeeInformation editData={{ id: 'staff' }} />;
    const { rerender } = renderWithProviders(editor());
    await screen.findByDisplayValue('Current (Tenant administrator)');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Reporting manager/i }));
    const other = await screen.findByRole('option', { name: 'Other (Tenant administrator)' });
    expect(screen.queryByRole('option', { name: 'Self' })).not.toBeInTheDocument();
    fireEvent.click(other);
    profile.tab = 'additionalFields';
    rerender(editor());
    const card = await screen.findByDisplayValue('Old');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(card, { target: { value: 'Updated' } });
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    await screen.findByLabelText('Edit staff information');
    profile.tab = 'assignReportingManager';
    rerender(editor());
    await screen.findByDisplayValue('Other (Tenant administrator)');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    await screen.findByDisplayValue('Current (Tenant administrator)');
    profile.tab = 'additionalFields';
    rerender(editor());
    await screen.findByDisplayValue('Updated');
    expect(profile.submit.mock.calls[0][0].body).not.toHaveProperty('reportingManagerId');
  });

  it('does not promote an additional details draft when the reporting manager is saved', async () => {
    profile.tab = 'additionalFields';
    const editor = () => <EmployeeInformation editData={{ id: 'staff' }} />;
    const { rerender } = renderWithProviders(editor());
    const card = await screen.findByDisplayValue('Old');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.change(card, { target: { value: 'Draft' } });
    profile.tab = 'assignReportingManager';
    rerender(editor());
    await screen.findByDisplayValue('Current (Tenant administrator)');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Reporting manager/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Other (Tenant administrator)' }));
    fireEvent.click(screen.getByLabelText('Save staff information'));
    await waitFor(() => expect(profile.submit).toHaveBeenCalledOnce());
    await screen.findByLabelText('Edit staff information');
    expect(profile.submit.mock.calls[0][0]).toEqual({
      id: 'staff',
      body: { reportingManagerId: 'new', reportingManagerKind: 'TenantAdministrator' },
    });
    profile.tab = 'additionalFields';
    rerender(editor());
    await screen.findByDisplayValue('Draft');
    fireEvent.click(screen.getByLabelText('Edit staff information'));
    fireEvent.click(screen.getByLabelText('Cancel staff information changes'));
    await screen.findByDisplayValue('Old');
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
