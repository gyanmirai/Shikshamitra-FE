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
  error: vi.fn(),
  family: { fatherDetails: { name: 'Alex' }, motherDetails: { name: 'Blair' } },
  work: [{ mediumStageName: 'School', designation: 'Teacher', startDate: '2020-01-01' }],
}));

vi.mock('src/hooks/use-search-param', () => ({
  useCustomSearchParams: () => ({ getAllParams: () => ({ infoTab: profile.tab }), setParam: vi.fn() }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type, options }: { type: string; options?: { skip?: boolean } }) => {
    if (type === 'mutation') return [() => ({ unwrap: profile.save })];
    if (options?.skip) return {};
    return { data: profile.tab === 'familyInformation' ? profile.family : profile.work };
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
vi.mock('./employee-form-fields/AdditionalDetailsFields', () => ({ AdditionalDetailsFields: [] }));
vi.mock('./employee-form-fields/AcademicPermissionFields', () => ({ AcademicPermissionFields: [] }));
vi.mock('./employee-account-email-action', () => ({ default: () => null }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('staff profile edits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profile.tab = 'familyInformation';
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
});
