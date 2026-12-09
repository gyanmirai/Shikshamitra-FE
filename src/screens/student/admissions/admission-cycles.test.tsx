import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';

import { Provider } from 'react-redux';
import { addIcon } from '@iconify/react';
import { GlobalIcons } from 'src/utils/icons';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionCyclesScreen from './admission-cycles';

type Filters = {
  academicYearId: string;
  status: '' | 0 | 1 | 2 | 3;
  windowStatus: '' | 0 | 1 | 2 | 3 | 4;
  search: string;
  columnFilters: string;
  page: number;
  rowsPerPage: number;
};

const mocks = vi.hoisted(() => ({
  filters: {
    academicYearId: '',
    status: '',
    windowStatus: '',
    search: '',
    columnFilters: '',
    page: 0,
    rowsPerPage: 10,
  } as Filters,
  update: vi.fn(),
  clear: vi.fn(),
  query: vi.fn(),
  result: {
    currentData: { items: [] as AdmissionCycle[], totalCount: 0 } as
      { items: AdmissionCycle[]; totalCount: number } | undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  errorToast: vi.fn(),
  successToast: vi.fn(),
  reopen: vi.fn(),
  dismissToast: vi.fn(),
  validate: vi.fn(),
  editProps: null as null | { open: boolean; editingCycle: AdmissionCycle | null },
  guardedProps: null as null | {
    action: string | null;
    validation: unknown;
    validationError?: string | null;
    onRetryValidation?: () => void;
    onReviseWindow?: () => void;
    onClose: () => void;
    onConfirm: (payload: { concurrencyStamp: string; newEndDate: string }) => Promise<void>;
  },
}));

vi.mock('./use-admission-cycle-filters', () => ({
  useAdmissionCycleFilters: () => ({
    filters: mocks.filters,
    update: mocks.update,
    clear: mocks.clear,
  }),
}));
vi.mock('src/redux/year/yearApi', () => ({
  useGetYearQuery: () => ({
    data: { items: [{ id: 'year-1', name: '2027-2028', startDate: '2027-04-01' }] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('src/redux/student/admissions/admission-cycles-api', () => ({
  useGetAdmissionCyclesQuery: (args: unknown) => {
    mocks.query(args);
    return mocks.result;
  },
  ...Object.fromEntries(
    [
      'Create',
      'Update',
      'Publish',
      'Close',
      'Archive',
      'Clone',
      'UpdateAdmissionCycleWindow',
      'Schedule',
      'Validate',
    ].map((action) => [
      action === 'UpdateAdmissionCycleWindow'
        ? 'useUpdateAdmissionCycleWindowMutation'
        : `use${action}AdmissionCycleMutation`,
      () => [vi.fn(), { isLoading: false }],
    ])
  ),
  useReopenAdmissionCycleMutation: () => [mocks.reopen, { isLoading: false }],
  useValidateAdmissionCycleMutation: () => [mocks.validate, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.errorToast, dismiss: mocks.dismissToast, success: mocks.successToast },
}));
// Dialog workflows have their own tests. Keep the real table, toolbar, row actions,
// skeletons, empty-state illustration and Student error presentation mounted here.
vi.mock('./admission-cycle-dialog', () => ({
  AdmissionCycleDialog: (props: NonNullable<typeof mocks.editProps>) => {
    mocks.editProps = props;
    return null;
  },
}));
vi.mock('./admission-cycle-action-dialog', () => ({
  AdmissionCycleActionDialog: (props: NonNullable<typeof mocks.guardedProps>) => {
    mocks.guardedProps = props;
    return null;
  },
}));
vi.mock('./admission-cycle-configuration-dialog', () => ({
  AdmissionCycleConfigurationDialog: () => null,
}));
vi.mock('./admission-settings-delete-dialog', () => ({
  AdmissionSettingsDeleteDialog: ({ target }: { target: { kind: string; id: string } }) => (
    <div role="dialog">{target.kind}/{target.id}</div>
  ),
}));
vi.mock('./admission-numbering-dialog', () => ({ AdmissionNumberingDrawer: () => null }));

// Register decorative icons locally so real components do not fetch Iconify data.
[
  ...Object.values(GlobalIcons),
  'mdi:cog-outline',
  'mdi:plus',
  'solar:restart-bold',
  'solar:magnifer-linear',
  'mingcute:close-line',
  'lucide:info',
  'eva:arrow-back-fill',
  'solar:pen-bold',
  'solar:trash-bin-trash-bold',
  'eva:more-vertical-fill',
  'solar:menu-dots-bold',
  'mdi:lock-open-outline',
  'fluent:filter-12-filled',
].forEach((name) => addIcon(name, { body: '<path d="M0 0h16v16H0z"/>', width: 16, height: 16 }));

const cycle: AdmissionCycle = {
  id: 'cycle-1',
  name: 'Fresh Admission',
  code: 'ADM27',
  academicYearId: 'year-1',
  academicYearName: '2027-2028',
  startDate: '2027-01-01',
  endDate: '2027-03-31',
  status: 0,
  windowStatus: 0,
  isAcceptingApplications: false,
  linkedOfferingCount: 2,
  activeOfferingCount: 1,
  applicationCount: 12,
  concurrencyStamp: 'stamp-1',
};

const theme = createTheme(defaultSettings);
function renderScreen(grants = ['Students.Admissions.Add', 'Students.Admissions.Delete']) {
  const state = {
    globalState: { currentYear: { id: 'year-1' } },
    auth: { permissions: grants.map((name) => ({ name, isGranted: true })) },
  };
  const store = configureStore({ reducer: () => state });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <AdmissionCyclesScreen />
      </ThemeProvider>
    </Provider>
  );
}

describe('Admission periods table states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.filters = {
      academicYearId: '',
      status: '',
      windowStatus: '',
      search: '',
      columnFilters: '',
      page: 0,
      rowsPerPage: 10,
    };
    Object.assign(mocks.result, {
      currentData: { items: [], totalCount: 0 },
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
    });
  });

  it.each(['success', 'failure'])(
    'ignores an older validation %s after cancel and reopening another cycle',
    async (outcome) => {
      let resolve!: (value: unknown) => void;
      let reject!: (reason: Error) => void;
      const stale = new Promise((accept, fail) => {
        resolve = accept;
        reject = fail;
      });
      const fresh = { isValid: true, errors: [], warnings: [] };
      mocks.validate
        .mockReturnValueOnce({ unwrap: () => stale })
        .mockReturnValueOnce({ unwrap: async () => fresh });
      mocks.result.currentData = { items: [cycle], totalCount: 1 };
      const view = renderScreen();
      const openPublish = async () => {
        const direct = screen.queryByRole('button', { name: 'Publish' });
        if (direct) fireEvent.click(direct);
        else {
          fireEvent.click(screen.getByRole('button', { name: /More actions/i }));
          fireEvent.click(await screen.findByRole('menuitem', { name: 'Publish' }));
        }
      };
      await openPublish();
      expect(mocks.guardedProps?.validation).toBeNull();
      act(() => mocks.guardedProps?.onClose());
      mocks.result.currentData = { items: [{ ...cycle, id: 'cycle-2' }], totalCount: 1 };
      // A table-state update refreshes rows without replacing the owning screen state.
      view.rerender(
        <Provider
          store={configureStore({
            reducer: () => ({
              globalState: { currentYear: { id: 'year-1' } },
              auth: { permissions: [{ name: 'Students.Admissions.Add', isGranted: true }] },
            }),
          })}
        >
          <ThemeProvider theme={theme}>
            <AdmissionCyclesScreen />
          </ThemeProvider>
        </Provider>
      );
      await openPublish();
      await waitFor(() => expect(mocks.guardedProps?.validation).toEqual(fresh));
      await act(async () => {
        if (outcome === 'success')
          resolve({ isValid: false, errors: [{ message: 'Old failure' }], warnings: [] });
        else reject(new Error('Old failure'));
        await Promise.resolve();
      });
      expect(mocks.guardedProps?.action).toBe('publish');
      expect(mocks.guardedProps?.validation).toEqual(fresh);
      expect(mocks.guardedProps?.validationError).toBeNull();
      expect(mocks.errorToast).not.toHaveBeenCalled();
    }
  );

  it('keeps Publish open and rechecks readiness after a failed request', async () => {
    const valid = { isValid: true, errors: [], warnings: [] };
    const failure = Object.assign(new Error('Readiness request failed'), {
      data: { detail: 'Unable to check readiness.' },
    });
    mocks.validate
      .mockReturnValueOnce({ unwrap: () => Promise.reject(failure) })
      .mockReturnValueOnce({ unwrap: () => Promise.resolve(valid) });
    mocks.result.currentData = { items: [cycle], totalCount: 1 };
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(mocks.guardedProps?.validationError).toBe('Unable to check readiness.')
    );
    expect(mocks.guardedProps?.action).toBe('publish');
    expect(mocks.guardedProps?.validation).toBeNull();

    await act(async () => mocks.guardedProps?.onRetryValidation?.());
    expect(mocks.validate).toHaveBeenNthCalledWith(2, cycle.id);
    expect(mocks.guardedProps?.validation).toEqual(valid);
    expect(mocks.guardedProps?.validationError).toBeNull();
  });

  it('opens the same draft in the editor when revising an ended window', async () => {
    const expiredDraft = { ...cycle, endDate: '2027-01-02' };
    const validation = {
      isValid: false,
      errors: [{ code: 'WindowEnded', message: 'Extend the window before publishing.' }],
      warnings: [],
    };
    mocks.validate.mockReturnValueOnce({ unwrap: () => Promise.resolve(validation) });
    mocks.result.currentData = { items: [expiredDraft], totalCount: 1 };
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(mocks.guardedProps?.validation).toEqual(validation));
    expect(mocks.editProps?.open).toBe(false);
    act(() => mocks.guardedProps?.onReviseWindow?.());

    expect(mocks.guardedProps?.action).toBeNull();
    expect(mocks.editProps).toMatchObject({ open: true, editingCycle: expiredDraft });
  });

  it.each(['isLoading', 'isFetching'] as const)(
    'keeps the known header, filters, table columns and pagination during %s without claiming empty',
    (loadingFlag) => {
      mocks.result.currentData = undefined;
      if (loadingFlag === 'isFetching') {
        Object.assign(mocks.result, { data: { items: [cycle], totalCount: 1 } });
      }
      mocks.result[loadingFlag] = true;
      renderScreen();

      expect(screen.getByRole('heading', { name: 'Admission Periods' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add Cycle' })).toBeEnabled();
      expect(screen.getByRole('combobox', { name: 'Academic Year' })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Search table' })).toBeInTheDocument();
      const table = screen.getByRole('table');
      expect(within(table).getAllByRole('columnheader', { hidden: true })).toHaveLength(7);
      const rows = table.querySelectorAll('tbody tr');
      expect(rows).toHaveLength(10);
      rows.forEach((row) => expect(row.querySelectorAll('td')).toHaveLength(7));
      expect(table.querySelector('.MuiSkeleton-root')).toBeInTheDocument();
      expect(within(table).queryByText('Fresh Admission')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to next page' })).toBeInTheDocument();
      expect(screen.queryByText(/No Admission Periods/)).not.toBeInTheDocument();
    }
  );

  it('renders supplied records, server totals and the standard table utilities', () => {
    mocks.result.currentData = { items: [cycle], totalCount: 36 };
    renderScreen();

    const table = screen.getByRole('table');
    expect(within(table).getByText('Fresh Admission')).toBeInTheDocument();
    const row = within(table).getByText('Fresh Admission').closest('tr')!;
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(within(row).getByText('12')).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Start Date' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'End Date' })).toBeInTheDocument();
    expect(within(table).getByText('01/01/2027')).toBeInTheDocument();
    expect(within(table).getByText('31/03/2027')).toBeInTheDocument();
    expect(screen.getByText('1–10 of 36')).toBeInTheDocument();
    expect(table.querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Columns' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /full.?screen/i })).toBeInTheDocument();
  });

  it('places Publish and Edit before the draft period menu', async () => {
    mocks.result.currentData = { items: [cycle], totalCount: 1 };
    renderScreen();

    const publish = screen.getByRole('button', { name: 'Publish' });
    const edit = screen.getByRole('button', { name: 'Edit' });
    const more = screen.getByRole('button', { name: 'More actions for Fresh Admission' });
    expect(within(publish.closest('td')!).getAllByRole('button')).toEqual([publish, edit, more]);
    fireEvent.click(more);
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Clone as Draft' })).not.toBeInTheDocument();
  });

  it('retains records and headings without a visible refresh loader', () => {
    mocks.result.currentData = { items: [cycle], totalCount: 1 };
    mocks.result.isFetching = true;
    renderScreen();
    expect(screen.getByText('Fresh Admission')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
  });

  it('uses the shared outlined Columns reset and only the four standard page sizes', async () => {
    mocks.result.currentData = { items: [cycle], totalCount: 36 };
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toHaveClass('MuiButton-outlined');
    expect(reset).toHaveStyle({ alignSelf: 'flex-start' });
    const search = screen.getByRole('textbox', { name: 'Search columns' });
    fireEvent.change(search, { target: { value: 'Cycle' } });
    fireEvent.click(reset);
    expect(search).toHaveValue('');
    fireEvent.keyDown(reset, { key: 'Escape' });

    const sizes = screen.getByRole('combobox', { name: /Rows per page/i });
    fireEvent.mouseDown(sizes);
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      '10',
      '25',
      '50',
      '100',
    ]);
    fireEvent.click(screen.getByRole('option', { name: '50' }));
    expect(mocks.update).toHaveBeenCalledWith({ page: 0, rowsPerPage: 50 });
  });

  it('shows the successful first-use empty state only after loading completes', () => {
    renderScreen();

    expect(screen.getByText('No Admission Periods Have Been Created Yet.')).toBeInTheDocument();
    expect(
      screen.queryByText('No Admission Periods Match the Selected Filters.')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('table').querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('keeps domain filters visible with a clear-filters action for their empty result', () => {
    mocks.filters.status = 2;
    renderScreen();

    expect(screen.getByRole('combobox', { name: 'Lifecycle' })).toHaveTextContent('Closed');
    expect(screen.getByText('No results found')).toBeInTheDocument();
    expect(
      screen.queryByText('No Admission Periods Have Been Created Yet.')
    ).not.toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole('table')).getByRole('button', { name: 'Clear filters' })
    );
    expect(mocks.update).toHaveBeenCalledWith({
      search: '',
      status: '',
      windowStatus: '',
      columnFilters: '',
    });
    expect(mocks.query).toHaveBeenLastCalledWith(expect.objectContaining({ status: 2 }));
  });

  it('shows a compact success toast after reopening an admission cycle', async () => {
    mocks.result.currentData = { items: [{ ...cycle, status: 2 }], totalCount: 1 };
    mocks.reopen.mockReturnValueOnce({ unwrap: () => Promise.resolve() });
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: /more actions for fresh admission/i }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reopen' }));
    expect(mocks.guardedProps?.action).toBe('reopen');

    await act(async () => {
      await mocks.guardedProps?.onConfirm({
        concurrencyStamp: cycle.concurrencyStamp,
        newEndDate: '2027-02-28',
      });
    });

    expect(mocks.successToast).toHaveBeenCalledExactlyOnceWith({
      message: 'Admission cycle reopened',
      compact: true,
    });
    expect(mocks.guardedProps?.action).toBeNull();
  });

  it('announces API failure through the Student toast without a successful-empty result', async () => {
    mocks.result.currentData = undefined;
    mocks.result.isError = true;
    renderScreen();

    await waitFor(() =>
      expect(mocks.errorToast).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unable to load this enrollment data.',
        })
      )
    );
    expect(screen.getByRole('heading', { name: 'Admission Periods' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry|reload/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Unable to load this enrollment data.')).not.toBeInTheDocument();
    expect
      .soft(screen.queryByText('No Admission Periods Have Been Created Yet.'))
      .not.toBeInTheDocument();
    expect
      .soft(screen.queryByText('No Admission Periods Match the Selected Filters.'))
      .not.toBeInTheDocument();
    // EmptyContent's shared decorative illustration also signals a successful empty result.
    expect
      .soft(screen.getByRole('table').querySelector('svg[viewBox="0 0 320 280"]'))
      .not.toBeInTheDocument();
    expect(screen.getByRole('table').querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
  });

  it('preserves exact Add/Delete permission gating on page and row actions', () => {
    mocks.result.currentData = { items: [cycle], totalCount: 1 };
    renderScreen(['Students.Admissions.View']);

    expect(screen.getByRole('button', { name: 'Add Cycle' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Numbering' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Delete ${cycle.name}` })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /More actions/i })).not.toBeInTheDocument();
    expect(screen.getByText('Fresh Admission')).toBeInTheDocument();
  });

  it('connects the rendered pagination and search to server query state', async () => {
    mocks.result.currentData = { items: [cycle], totalCount: 36 };
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(mocks.update).toHaveBeenCalledWith({ page: 1, rowsPerPage: 10 });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search table' }), {
      target: { value: '  Fresh Admission  ' },
    });
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ search: 'Fresh Admission' }));
  });

  it('applies the Status header filter without clearing the Application Window filter', async () => {
    mocks.filters.windowStatus = 4;
    mocks.result.currentData = { items: [cycle], totalCount: 36 };
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Filter Status', hidden: true }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Status *' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Draft' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({
      status: 0, windowStatus: 4, columnFilters: '',
    }));
    expect(screen.queryByRole('button', { name: 'Filter Actions' })).not.toBeInTheDocument();
  });

  it('shows one status for each published or closed application window', () => {
    mocks.result.currentData = {
      items: [
        { ...cycle, status: 1, windowStatus: 1, name: 'Accepting applications' },
        { ...cycle, id: 'cycle-2', status: 1, windowStatus: 2, name: 'Applications ended' },
        { ...cycle, id: 'cycle-3', status: 1, windowStatus: 3, name: 'Applications closed' },
      ],
      totalCount: 3,
    };
    renderScreen();

    const table = within(screen.getByRole('table'));
    expect(table.queryByText('Window', { exact: true })).not.toBeInTheDocument();
    expect(table.queryByText('Open', { exact: true })).not.toBeInTheDocument();
    [/Applications ended/, /Applications closed/].forEach((name) => {
      const row = within(table.getByRole('row', { name }));
      expect(row.getByText('Closed')).toBeVisible();
      expect(row.queryByText('Published')).not.toBeInTheDocument();
    });
    expect(within(table.getByRole('row', { name: /Accepting applications/ })).getByText('Published')).toBeVisible();
  });

  it('keeps Edit disabled and opens deletion review for a published cycle with linked records', async () => {
    mocks.result.currentData = { items: [{ ...cycle, status: 1, windowStatus: 1 }], totalCount: 1 };
    renderScreen();

    const edit = screen.getByRole('button', { name: 'Edit' });
    const remove = screen.getByRole('button', { name: `Delete ${cycle.name}` });
    expect(edit).toBeDisabled();
    expect(remove).toBeEnabled();

    fireEvent.mouseOver(edit.parentElement!);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Published cycles cannot be edited.');
    fireEvent.click(remove);
    expect(screen.getByRole('dialog')).toHaveTextContent('cycle/cycle-1');
  });

  it('restores both status chips from the same filters used by selectors and the server', () => {
    mocks.filters.status = 0;
    mocks.filters.windowStatus = 4;
    renderScreen();

    expect(screen.getByRole('combobox', { name: 'Lifecycle' })).toHaveTextContent('Draft');
    expect(screen.getByRole('combobox', { name: 'Application Window' })).toHaveTextContent(
      'Archived'
    );
    expect(screen.getByRole('button', { name: /Status.*Equals.*Draft/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Window.*Equals.*Archived/ })).toBeInTheDocument();
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 0, windowStatus: 4 })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear (2)' }));
    expect(mocks.update).toHaveBeenCalledWith({ status: '', windowStatus: '', columnFilters: '' });
  });

  it('filters application windows from the toolbar after the Window column is removed', () => {
    renderScreen();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Application Window' }));
    fireEvent.click(screen.getByRole('option', { name: 'Ended' }));
    expect(mocks.update).toHaveBeenCalledWith({ windowStatus: 2 });
  });

  it('sends restored name and date criteria to the API rather than filtering the loaded page', () => {
    mocks.filters.columnFilters =
      '[{"column":"name","type":"contains","value":"Fresh","valueType":"string"},{"column":"endDate","type":"before","value":"01-04-2027","valueType":"date"}]';
    mocks.filters.page = 2;
    mocks.result.currentData = { items: [cycle], totalCount: 36 };
    renderScreen();

    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        columnFilters: mocks.filters.columnFilters,
        skipCount: 20,
      })
    );
    ['Cycle', 'Start Date', 'End Date', 'Offerings', 'Applications', 'Status'].forEach(
      (heading) =>
        expect(
          screen.getByRole('button', { name: `Filter ${heading}`, hidden: true })
        ).toBeInTheDocument()
    );
  });

  it('applies an applications range including zero through the shared numeric editor', async () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Filter Applications' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Filter Type *' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Between' }));
    fireEvent.change(await screen.findByRole('spinbutton', { name: 'Applications Min *' }), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Applications Max *' }), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        status: '',
        windowStatus: '',
        columnFilters:
          '[{"column":"applicationCount","type":"between","value":{"min":0,"max":12},"valueType":"number"}]',
      })
    );
  });

  it('clears an empty search without dropping the selected academic year', () => {
    mocks.filters.academicYearId = 'year-1';
    mocks.filters.search = 'missing';
    renderScreen();
    fireEvent.click(
      within(screen.getByRole('table')).getByRole('button', { name: 'Clear search' })
    );
    expect(mocks.update).toHaveBeenCalledWith({ search: '' });
    expect(mocks.clear).not.toHaveBeenCalled();
  });
});
