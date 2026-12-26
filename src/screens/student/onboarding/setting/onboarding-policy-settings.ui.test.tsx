import { GlobalIcons } from 'src/utils/icons';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import OnboardingSettingsPage from './onboarding-settings-page';
import { defaultOnboardingSettings } from '../onboarding-settings-model';
import { OnboardingSettingsProvider } from '../onboarding-settings-context';
import { GrNumberSettingsScreen, RollNumberSettingsScreen } from './onboarding-number-settings';

const auth = vi.hoisted(() => ({ canConfigure: true }));
const alerts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: alerts,
}));
beforeEach(() => {
  auth.canConfigure = true;
  alerts.success.mockClear();
  alerts.error.mockClear();
});
vi.mock('react-redux', () => ({
  useSelector: (select: any) => select({ globalState: { currentYear: { id: 'year' } }, auth: { permissions: [
    { name: 'Students.Onboarding.View', isGranted: true },
    { name: 'Students.Onboarding.Add', isGranted: auth.canConfigure },
  ] } }),
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentGrNumberPreviewsQuery: () => ({ currentData: undefined, isFetching: false }),
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({ requestNavigation: (run: () => void) => run() }),
}));


vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock('src/components/custom-tabs', () => ({
  CustomTabs: ({ children }: { children: React.ReactNode }) => <div role="tablist">{children}</div>,
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, children }: { open: boolean; title: string; children: React.ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('src/routes/hooks', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/student/onboarding/settings/numbering-placement',
  useSearchParams: () => new URLSearchParams('tab=gr-number'),
}));

vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({
    heading,
    description,
    action,
    links,
  }: {
    heading: string;
    description: string;
    action?: React.ReactNode;
    links: Array<{ name: string; href?: string }>;
  }) => (
    <div data-testid="custom-breadcrumbs">
      <h1 data-testid="breadcrumb-heading">{heading}</h1>
      <p>{description}</p>
      <nav aria-label="Breadcrumb">
        {links.map((link) =>
          link.href ? (
            <a key={link.name} href={link.href}>
              {link.name}
            </a>
          ) : (
            <span key={link.name}>{link.name}</span>
          )
        )}
      </nav>
      {action}
    </div>
  ),
}));

vi.mock('../onboarding-configuration-scope-bar', () => ({
  OnboardingConfigurationScopeBar: () => <div data-testid="configuration-scope" />,
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    tableTitle,
    columns,
    data = [],
    isFilter,
    searchFieldProps,
  }: {
    tableTitle: string;
    columns: Array<{
      id: string;
      label: string;
      filterType?: string;
      enumOptions?: Array<{ label: string; value: string }>;
      isFilter?: boolean;
      isSort?: boolean;
      render?: (value: unknown, row: Record<string, unknown>) => React.ReactNode;
    }>;
    data?: Array<Record<string, unknown>>;
    isFilter?: boolean;
    searchFieldProps?: { placeholder?: string };
  }) => (
    <div data-testid="customizable-table" data-filters-enabled={isFilter !== false}
      data-search-placeholder={searchFieldProps?.placeholder}>
      <h3>{tableTitle}</h3>
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} data-filter-type={column.filterType}
                data-filter-options={column.enumOptions?.map((option) => option.value).join('|')}
                data-filterable={column.isFilter !== false}
                data-sortable={column.isSort !== false}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, rowIndex) => (
            <tr key={String(row.id ?? rowIndex)}>
              {columns.map((column) => (
                <td key={column.id}>
                  {column.render
                    ? column.render(row[column.id], row)
                    : String(row[column.id] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
}));

vi.mock('./use-onboarding-academic-structure', () => {
  const boards = [
      {
        id: 'board-cbse',
        name: 'CBSE', type: 0,
        educationMediums: [
          {
            id: 'medium-cbse-english',
            name: 'English',
            educationMediumStages: [
              {
                id: 'stage-cbse-secondary',
                name: 'Secondary',
                standards: [
                  {
                    id: 'grade-6',
                    name: 'Grade 6',
                    divisions: [{ id: 'division-cbse-6-a', name: 'A' }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'board-gseb',
        name: 'GSEB', type: 1,
        educationMediums: [
          {
            id: 'medium-gseb-gujarati',
            name: 'Gujarati',
            educationMediumStages: [
              {
                id: 'stage-gseb-primary',
                name: 'Primary',
                standards: [
                  {
                    id: 'standard-4',
                    name: 'Standard 4',
                    divisions: [{ id: 'division-gseb-4-a', name: 'A' }],
                  },
                ],
              },
            ],
          },
        ],
      },
  ];
  return {
    useOnboardingAcademicStructure: () => ({
      boards, allBoards: boards,
      campuses: [
        { id: 'campus-north', code: 'N', name: 'North Campus' },
        { id: 'campus-south', code: 'S', name: 'South Campus' },
      ],
      campusesLoading: false, campusesError: false,
    }),
    getOnboardingSchoolLevelName: (_board: string, _medium: string, stage: string) => stage,
  };
});


const choose = (label: string, option: string, multiple = false) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: option }));
  if (multiple) fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
};
const selectAcademicPath = () => {
  choose('Board', 'CBSE');
  choose('Medium', 'English');
  choose('Class', 'Grade 6', true);
};
const selectGrBoardScope = () => {
  choose('Board', 'CBSE');
  fireEvent.click(screen.getByRole('radio', { name: 'All sections in this board' }));
};
const confirmPublish = () => fireEvent.click(
  within(screen.getByRole('dialog', { name: /^Publish/ })).getByRole('button', { name: 'Publish' })
);
const renderSettings = (children: React.ReactNode, onPersist?: any, initialSettings = defaultOnboardingSettings) => render(
  <LocalizationProvider dateAdapter={AdapterDayjs}>
    <OnboardingSettingsProvider onPersist={onPersist} initialSettings={initialSettings}>{children}</OnboardingSettingsProvider>
  </LocalizationProvider>
);

describe('Onboarding numbering settings', () => {
  it.each([
    { Screen: GrNumberSettingsScreen, action: 'Add series', title: 'Add GR Number Series' },
    {
      Screen: RollNumberSettingsScreen,
      action: 'Roll number rule',
      title: 'Roll Number Rule',
    },
  ])('uses the standard drawer heading and close icon for $title', ({ Screen, action, title }) => {
    renderSettings(<Screen />);
    fireEvent.click(screen.getByRole('button', { name: action }));
    const drawer = screen.getByRole('dialog', { name: title });
    expect(within(drawer).getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(within(drawer).getByRole('button', { name: 'Draft' })).toBeVisible();
    expect(within(drawer).getByRole('button', { name: 'Publish' })).toBeVisible();
    expect(within(drawer).getByRole('heading', { name: title, level: 2 })).toHaveClass(
      'MuiTypography-h6'
    );
    const close = within(drawer).getByRole('button', { name: `Close ${title}` });
    expect(close.querySelector(`[data-icon="${GlobalIcons.cancel}"]`)).toBeInTheDocument();
  });

  it.each(['create', 'edit'] as const)('saves a cleared optional GR maximum as null on %s', async (mode) => {
    const persist = vi.fn().mockResolvedValue(undefined);
    const initial = structuredClone(defaultOnboardingSettings);
    initial.grNumber.configurations[0].maximumNumber = 500;
    renderSettings(<GrNumberSettingsScreen />, persist, initial);
    fireEvent.click(screen.getByRole('button', { name: mode === 'create' ? 'Add series' : 'Edit Default GR series' }));
    if (mode === 'create') fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'No upper limit' } });
    selectGrBoardScope();
    const maximum = screen.getByRole('spinbutton', { name: 'Maximum number' });
    expect(maximum).not.toBeRequired();
    fireEvent.change(maximum, { target: { value: '500' } });
    fireEvent.change(maximum, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(persist).toHaveBeenCalledOnce());
    const { configurations } = JSON.parse(JSON.stringify(persist.mock.calls[0][1])).grNumber;
    expect(configurations[mode === 'create' ? configurations.length - 1 : 0].maximumNumber).toBeNull();
  });

  it('shows a maximum-number server rejection in a toast and keeps the entered draft', async () => {
    const persist = vi.fn().mockRejectedValue({ status: 400, data: {
      errorCode: 'Students.Onboarding.PolicyScopeInvalid',
      detail: 'One or more business rules were violated.',
      data: { Reason: 'Invalid maximumNumber in onboarding settings.' },
    } });
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'Retry maximum' } });
    selectGrBoardScope();
    const maximum = screen.getByRole('spinbutton', { name: 'Maximum number' });
    fireEvent.change(maximum, { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    const message = 'Enter a whole maximum number, or leave it blank for no limit.';
    await waitFor(() => expect(alerts.error).toHaveBeenCalledExactlyOnceWith({ message }));
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(maximum).toHaveValue(100);
    expect(screen.getByRole('textbox', { name: /Series name/ })).toHaveValue('Retry maximum');
  });

  it.each(['0', '-1', '1.5', '9007199254740992', '9'])('blocks invalid GR maximum %s before saving', async (maximum) => {
    const persist = vi.fn();
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'Invalid maximum' } });
    selectGrBoardScope();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Starting number' }), { target: { value: '10' } });
    const maximumInput = screen.getByRole('spinbutton', { name: 'Maximum number' });
    fireEvent.change(maximumInput, { target: { value: maximum } });
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(maximumInput).toHaveAttribute('aria-invalid', 'true'));
    expect(persist).not.toHaveBeenCalled();
  });

  it.each(['gr', 'roll'] as const)('saves an inherited %s draft before publishing it', async (kind) => {
    const persist = vi.fn().mockResolvedValue(undefined);
    const section = kind === 'gr' ? 'grNumber' : 'rollNumber';
    renderSettings(kind === 'gr' ? <GrNumberSettingsScreen /> : <RollNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', {
      name: kind === 'gr' ? 'Publish Default GR series' : 'Publish All classes',
    }));
    confirmPublish();
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(2));
    expect(persist.mock.calls.map((call) => call[2])).toEqual(['caller', 'caller']);
    expect(persist.mock.calls[0][1][section].configurations[0])
      .toMatchObject({ status: 'draft', isActive: false });
    expect(persist.mock.calls[1][1][section].configurations[0])
      .toMatchObject({ status: 'published', isActive: true });
  });

  it('announces the publishing row while persistence is pending', async () => {
    let finish!: () => void;
    const persist = vi
      .fn()
      .mockResolvedValue(undefined)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          })
      );
    renderSettings(<GrNumberSettingsScreen />, persist);
    const publish = screen.getByRole('button', { name: 'Publish Default GR series' });
    fireEvent.click(publish);
    confirmPublish();
    expect(publish).toHaveAttribute('aria-busy', 'true');
    expect(publish).toBeDisabled();
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await act(async () => {
      finish();
    });
  });

  it('does not publish if saving the inherited draft fails and shows the backend reason', async () => {
    const persist = vi.fn().mockRejectedValue({
      data: { data: { Reason: 'Refresh the configuration before publishing.' } },
    });
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Publish Default GR series' }));
    confirmPublish();
    await waitFor(() => expect(alerts.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Refresh the configuration before publishing.',
    }));
    expect(persist).toHaveBeenCalledTimes(1);
    expect(persist.mock.calls[0][1].grNumber.configurations[0])
      .toMatchObject({ status: 'draft', isActive: false });
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  it('retains the saved draft after a publish failure and retries without another draft save', async () => {
    const persist = vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ data: { data: { Reason: 'Refresh and retry publication.' } } })
      .mockResolvedValueOnce(undefined);
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Publish Default GR series' }));
    confirmPublish();
    await waitFor(() => expect(alerts.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Refresh and retry publication.',
    }));
    expect(alerts.success).not.toHaveBeenCalled();
    expect(persist).toHaveBeenCalledTimes(2);
    confirmPublish();
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(3));
    expect(persist.mock.calls[2][1].grNumber.configurations[0])
      .toMatchObject({ status: 'published', isActive: true });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Publish Default GR series' }))
      .not.toBeInTheDocument());
  });

  it('allows a View-only user to read numbering rules without edit or publish actions', () => {
    auth.canConfigure = false;
    renderSettings(<GrNumberSettingsScreen />);
    expect(screen.getByTestId('customizable-table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add series' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Edit |Publish |Create draft version/ })).not.toBeInTheDocument();
  });

  it('splits academic columns and exposes the draft/published lifecycle', () => {
    renderSettings(<GrNumberSettingsScreen />);
    const table = within(screen.getByTestId('customizable-table'));
    ['Board', 'Medium', 'School level', 'Class'].forEach((name) =>
      expect(table.getByRole('columnheader', { name })).toBeInTheDocument());
    expect(table.queryByRole('columnheader', { name: 'Version' })).not.toBeInTheDocument();
    expect(table.queryByRole('columnheader', { name: 'Next number' })).not.toBeInTheDocument();
    expect(table.getByRole('columnheader', { name: 'Status' }))
      .toHaveAttribute('data-filter-options', 'draft|published|superseded');
    expect(table.queryByRole('columnheader', { name: 'Sequence scope' })).not.toBeInTheDocument();
  });

  it('uses board-wide scope for CBSE GR and saves a draft', async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'CBSE Class 6' } });
    selectGrBoardScope();
    ['School levels', 'Divisions', 'Sequence scope', 'Reset policy', 'Format pattern', 'Effective from'].forEach((name) =>
      expect(screen.queryByLabelText(name, { exact: false })).not.toBeInTheDocument());
    const drawer = within(screen.getByRole('dialog'));
    expect(drawer.queryByRole('switch', { name: 'Allow manual GR entry' })).not.toBeInTheDocument();
    expect(drawer.queryByText('Leave blank for no limit.')).not.toBeInTheDocument();
    expect(drawer.getAllByText('Draft')).toHaveLength(1);
    fireEvent.click(drawer.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    const saved = persist.mock.calls[0][1].grNumber.configurations.at(-1);
    expect(saved).toMatchObject({ status: 'draft', version: 1, isActive: false, grUniquenessScope: 'board', boardIds: ['board-cbse'], stageMode: 'all', divisionMode: 'all', requireManualApproval: false, manualEntryAllowed: true });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 10000 });
    fireEvent.click(await screen.findByRole('button', { name: 'Publish CBSE Class 6' }));
    confirmPublish();
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(2));
    expect(persist.mock.calls[1][1].grNumber.configurations.at(-1)).toMatchObject({ status: 'published', isActive: true });
  });

  it('offers section scope for GSEB GR without requiring a medium or class', () => {
    renderSettings(<GrNumberSettingsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    choose('Board', 'GSEB');
    fireEvent.click(screen.getByRole('radio', { name: 'Selected section only' }));
    choose('Section', 'Primary');
    expect(screen.getByRole('combobox', { name: 'Section' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Medium' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Divisions' })).not.toBeInTheDocument();
  });

  it('saves Roll ordering with fixed class/division sequencing and separate change control', async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    renderSettings(<RollNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Roll number rule' }));
    selectAcademicPath();
    expect(screen.queryByRole('combobox', { name: 'School levels' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Divisions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Numbering scope/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton', { name: /Starting number/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Grouping' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Name format' })).toBeInTheDocument();
    choose('Grouping', 'Boys First'); choose('Name format', 'Surname First');
    choose('Sort direction', 'Z–A');
    expect(screen.getByRole('switch', { name: /Require reason for roll number changes/i })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    expect(persist.mock.calls[0][1].rollNumber.configurations.at(-1)).toMatchObject({ grouping: 'boys-first', nameFormat: 'surname-first', arrangeType: 'descending', orderingRules: [{ field: 'studentName', direction: 'descending' }], startingNumber: 1, numberingScope: 'class-division', requireChangeReason: true, status: 'draft', isActive: false });
  });

  it('creates a new draft identity for a published rule and supersedes it only on publish', async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    const publishedSettings = structuredClone(defaultOnboardingSettings);
    publishedSettings.grNumber.configurations[0] = { ...publishedSettings.grNumber.configurations[0], status: 'published', isActive: true };
    renderSettings(<GrNumberSettingsScreen />, persist, publishedSettings);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Default GR series' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'Updated series' } });
    selectGrBoardScope();
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Update GR Number Series?' });
    expect(persist).not.toHaveBeenCalled();
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(2));
    const configs = persist.mock.calls[0][1].grNumber.configurations;
    expect(configs[0].isActive).toBe(true);
    expect(configs.at(-1)).toMatchObject({ version: 2, previousVersionId: 'default-gr-series', status: 'draft' });
    expect(configs.at(-1).id).not.toBe('default-gr-series');
    expect(persist.mock.calls[1][1].grNumber.configurations[0]).toMatchObject({ status: 'superseded', isActive: false });
    expect(persist.mock.calls[1][1].grNumber.configurations.at(-1)).toMatchObject({
      id: configs.at(-1).id, status: 'published', isActive: true,
    });
  });

  it('publishes a new Roll Number rule directly from the drawer after confirmation', async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    renderSettings(<RollNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Roll number rule' }));
    selectAcademicPath();
    const drawer = screen.getByRole('dialog', { name: 'Roll Number Rule' });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Publish' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Publish Roll Number Rule?' });
    expect(persist).not.toHaveBeenCalled();
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(2));
    const draft = persist.mock.calls[0][1].rollNumber.configurations.at(-1);
    expect(draft).toMatchObject({ status: 'draft', isActive: false });
    expect(persist.mock.calls[1][1].rollNumber.configurations.at(-1)).toMatchObject({
      id: draft.id, status: 'published', isActive: true,
    });
  });

  it('preserves a failed draft and shows an error without reporting success', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('Save failed'));
    renderSettings(<GrNumberSettingsScreen />, persist);
    fireEvent.click(screen.getByRole('button', { name: 'Add series' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Series name/ }), { target: { value: 'Retry series' } });
    selectGrBoardScope(); fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(alerts.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Could not save the draft. Try again.',
    }));
    expect(alerts.success).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: /Series name/ })).toHaveValue('Retry series');
  });

  it('merges login and numbering settings without a division tab or duplicate page heading', () => {
    renderSettings(<OnboardingSettingsPage />);
    expect(screen.getAllByTestId('breadcrumb-heading')).toHaveLength(1);
    expect(screen.queryByRole('tab', { name: 'App Login' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'GR Number' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Roll Number' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Division Changes' })).not.toBeInTheDocument();
  });
});
