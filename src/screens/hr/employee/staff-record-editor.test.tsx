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
vi.mock('./employee-form-fields/InformationFields', async () => ({
  ...(await import('./employee-form-fields/staff-information-card')),
  InformationFields: [],
}));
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
