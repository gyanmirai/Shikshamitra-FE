import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { HrSetupEditorContext } from 'src/screens/hr/setup/hr-setup-editor-context';
import { act, render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';

import { PayrollComponentForm } from './payroll-component-form';
import { PayrollComponentScreen } from './payroll-component-screen';

const mocks = vi.hoisted(() => ({
  addEarning: vi.fn(),
  updateEarning: vi.fn(),
  addDeduction: vi.fn(),
  updateDeduction: vi.fn(),
  preview: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
  earningOptions: vi.fn(),
  deductionOptions: vi.fn(),
  retryOptions: vi.fn(),
  earningOptionItems: [] as any[],
  deductionOptionItems: [] as any[],
  optionsError: false,
  tableFetching: false,
  deletePreviewFetching: false,
  currentRowsAvailable: true,
  earning: {
    id: 'earning-1',
    earningComponentName: 'Existing earning',
    earningType: 'FIXED',
    calculationType: 'AMOUNT',
    amount: 100,
    visibleInPayslip: true,
  },
  deduction: {
    id: 'deduction-1',
    deductionComponentName: 'Existing deduction',
    deductionType: 'FIXED',
    calculationType: 'AMOUNT',
    amount: 100,
    visibleInPayslip: true,
  },
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: { action: ReactNode }) => <header>{action}</header>,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data, columns, isLoading, isRefreshing }: any) =>
    isLoading ? (
      <div role="status" aria-label="Loading component rows" />
    ) : (
      <div>
        {isRefreshing && <div role="status" aria-label="Refreshing component rows" />}
        {data.map((row: any) => (
          <div key={row.id}>
            {columns.find((column: any) => column.id === 'action')?.render(null, row)}
          </div>
        ))}
      </div>
    ),
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/screens/hr/hooks/use-hr-table-query', () => ({
  useHrTableQuery: (_options: unknown, result: any) => ({ ...result, tableProps: {} }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation, params, options }: any) =>
    currentQueryAndMutation(params, options),
}));
vi.mock('src/screens/hr/payroll/setting/earning-esi-treatment-dialog', () => ({
  EarningEsiTreatmentDialog: () => null,
}));
vi.mock('src/routes/components', () => ({
  RouterLink: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));
vi.mock('src/redux/hr/employee-payroll-api', () => {
  const mutation = (request: any) => [request, { isLoading: false }];
  const query = (row: any) => ({
    data: { items: [row], totalCount: 1 },
    currentData: mocks.currentRowsAvailable ? { items: [row], totalCount: 1 } : undefined,
    isLoading: false,
    isFetching: mocks.tableFetching,
    refetch: mocks.refetch,
  });
  const previewQuery = () => ({
    data: { previewHash: 'preview-hash' },
    currentData: mocks.deletePreviewFetching ? undefined : { previewHash: 'preview-hash' },
    isFetching: mocks.deletePreviewFetching,
    isError: false,
    refetch: mocks.refetch,
  });
  const optionsQuery = (kind: 'earning' | 'deduction', args: unknown, options: any) => {
    const request = kind === 'earning' ? mocks.earningOptions : mocks.deductionOptions;
    request(args, options);
    const items = kind === 'earning' ? mocks.earningOptionItems : mocks.deductionOptionItems;
    return {
      currentData:
        options?.skip || mocks.optionsError ? undefined : { items, totalCount: items.length },
      isError: !options?.skip && mocks.optionsError,
      isFetching: false,
      refetch: mocks.retryOptions,
    };
  };
  return {
    useGetEarningComponentsQuery: () => query(mocks.earning),
    useGetDeductionComponentsQuery: () => query(mocks.deduction),
    useGetEarningComponentOptionsQuery: (args: unknown, options: any) =>
      optionsQuery('earning', args, options),
    useGetDeductionComponentOptionsQuery: (args: unknown, options: any) =>
      optionsQuery('deduction', args, options),
    useAddEarningComponentMutation: () => mutation(mocks.addEarning),
    useUpdateEarningComponentMutation: () => mutation(mocks.updateEarning),
    useAddDeductionComponentMutation: () => mutation(mocks.addDeduction),
    useUpdateDeductionComponentMutation: () => mutation(mocks.updateDeduction),
    useDeleteEarningComponentMutation: () => mutation(mocks.remove),
    useDeleteDeductionComponentMutation: () => mutation(mocks.remove),
    usePreviewEarningComponentUpdateImpactMutation: () => mutation(mocks.preview),
    usePreviewDeductionComponentUpdateImpactMutation: () => mutation(mocks.preview),
    usePreviewEarningComponentDeleteImpactQuery: previewQuery,
    usePreviewDeductionComponentDeleteImpactQuery: previewQuery,
  };
});

const theme = createTheme(defaultSettings);
function renderEditor(ui: ReactNode, actions = ['View', 'Add', 'Delete']) {
  const permissions = ['EarningComponents', 'DeductionComponents'].flatMap((feature) =>
    actions.map((action) => ({
      name: `HR.PayrollManagement.Settings.${feature}.${action}`,
      isGranted: true,
    }))
  );
  const store = configureStore({
    reducer: {
      auth: () => ({ permissions }),
      globalState: () => ({ currentYear: { id: 'year' } }),
      confirmPopup,
    },
  });
  const wrap = (children: ReactNode) => (
    <Provider store={store}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Provider>
  );
  const view = render(wrap(ui));
  return { ...view, rerender: (next: ReactNode) => view.rerender(wrap(next)) };
}

const cases = [
  {
    kind: 'earning',
    row: mocks.earning,
    add: mocks.addEarning,
    update: mocks.updateEarning,
  },
  {
    kind: 'deduction',
    row: mocks.deduction,
    add: mocks.addDeduction,
    update: mocks.updateDeduction,
  },
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.optionsError = false;
  mocks.tableFetching = false;
  mocks.deletePreviewFetching = false;
  mocks.currentRowsAvailable = true;
  mocks.earningOptionItems = [mocks.earning];
  mocks.deductionOptionItems = [mocks.deduction];
  [
    mocks.addEarning,
    mocks.addDeduction,
    mocks.updateEarning,
    mocks.updateDeduction,
    mocks.remove,
  ].forEach((request) => request.mockReturnValue({ unwrap: async () => ({ id: 'saved' }) }));
  mocks.preview.mockReturnValue({
    unwrap: async () => ({
      previewHash: 'preview-hash',
      effectiveMonth: '2026-10',
      syncedEmployeeCount: 1,
    }),
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(cases)('$kind component sessions', ({ kind, row, add, update }) => {
  it('keeps the delete confirmation mounted and blocks deletion until impact loads', async () => {
    mocks.deletePreviewFetching = true;
    const view = renderEditor(<PayrollComponentScreen kind={kind} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: new RegExp(`Delete ${kind} Component`, 'i') });
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(within(dialog).getByRole('status')).toHaveTextContent('Loading payroll impact');
    expect(deleteButton).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(mocks.remove).not.toHaveBeenCalled();
    mocks.deletePreviewFetching = false;
    view.rerender(<PayrollComponentScreen kind={kind} />);
    expect(screen.getByRole('dialog', { name: new RegExp(`Delete ${kind} Component`, 'i') })).toBe(dialog);
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledExactlyOnceWith({ id: row.id, previewHash: 'preview-hash' }));
  });

  it('keeps the pressed Edit button mounted when a background refresh begins', async () => {
    const view = renderEditor(<PayrollComponentScreen kind={kind} />);
    const edit = screen.getByRole('button', { name: 'Edit' });
    fireEvent.mouseDown(edit);
    mocks.tableFetching = true;
    view.rerender(<PayrollComponentScreen kind={kind} />);
    expect(edit.isConnected).toBe(true);
    expect(screen.getByRole('button', { name: 'Edit' })).toBe(edit);
    expect(screen.getByRole('status', { name: 'Refreshing component rows' })).toBeVisible();
    fireEvent.mouseUp(edit);
    fireEvent.click(edit);
    expect(
      await screen.findByRole('dialog', { name: new RegExp(`Edit ${kind} Component`, 'i') })
    ).toBeVisible();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(add).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('uses loading rows when the current query scope has no data instead of showing a prior scope', () => {
    mocks.currentRowsAvailable = false;
    mocks.tableFetching = true;
    renderEditor(<PayrollComponentScreen kind={kind} />);
    expect(screen.getByRole('status', { name: 'Loading component rows' })).toBeVisible();
    expect(screen.queryByRole('status', { name: 'Refreshing component rows' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  async function createNew(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: `Add ${kind}` }));
    const name = screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') });
    expect(name).toHaveValue('');
    await user.click(name);
    await user.paste(`New ${kind}`);
    await user.click(screen.getByRole('combobox', { name: 'Calculation Type *' }));
    await user.click(screen.getByRole('option', { name: 'Amount Based' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount *' }), '500');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(add).toHaveBeenCalledOnce());
    expect(add.mock.calls[0][0].body).toMatchObject({
      [`${kind}ComponentName`]: `New ${kind}`,
      amount: 500,
    });
  }

  it('describes only the configured calculation type and amount', async () => {
    const user = userEvent.setup();
    renderEditor(<PayrollComponentForm kind={kind} editData={null} handleClose={vi.fn()} />);
    expect(screen.getByText('Choose how to calculate this component.')).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Calculation Type *' }));
    await user.click(screen.getByRole('option', { name: 'Amount Based' }));
    expect(screen.getByText('Enter the fixed amount.')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Amount *' }), '1000');
    expect(screen.getByText(/has a fixed amount of/)).toHaveTextContent(/₹\s*1,000\./);
    await user.click(screen.getByRole('combobox', { name: new RegExp(`^${kind} Type`, 'i') }));
    await user.click(screen.getByRole('option', { name: 'Variable' }));
    expect(screen.getByText('The amount can vary by staff member.')).toBeVisible();
    expect(screen.queryByText(/has a fixed amount of/)).toBeNull();
  });

  it('returns a rejected rename to the name field and previews the correction again', async () => {
    const user = userEvent.setup();
    const code =
      kind === 'earning'
        ? 'ShikshaMitra:EarningComponentNameAlreadyExists'
        : 'ShikshaMitra:DeductionComponentNameAlreadyExists';
    const error = Object.assign(new Error('Name conflict'), { status: 400, data: { error: { code } } });
    update.mockReturnValueOnce({ unwrap: () => Promise.reject(error) });
    renderEditor(<PayrollComponentScreen kind={kind} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const name = screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') });
    await user.clear(name);
    await user.paste('Existing');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await user.click(await screen.findByRole('button', { name: 'Save synced only' }));
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveValue('Existing');
    expect(name).toHaveAccessibleDescription(/already uses this name/i);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Payroll Impact Preview' })).toBeNull()
    );
    await user.clear(name);
    await user.paste('Corrected');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await user.click(await screen.findByRole('button', { name: 'Save synced only' }));
    expect(mocks.preview).toHaveBeenCalledTimes(2);
    expect(update.mock.calls[1][0].body).toMatchObject({ [`${kind}ComponentName`]: 'Corrected' });
  });

  it('opens a blank create session after a successful edit', async () => {
    const user = userEvent.setup();
    renderEditor(<PayrollComponentScreen kind={kind} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    const preview = await screen.findByRole('dialog', { name: 'Payroll Impact Preview' });
    expect(preview).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save synced only' }));
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    await createNew(user);
    expect(update).toHaveBeenCalledOnce();
  });

  it('locks close, fields and a second session while create is pending', async () => {
    const user = userEvent.setup();
    let finishSave: (value: unknown) => void = () => {};
    add.mockReturnValueOnce({
      unwrap: () =>
        new Promise((resolve) => {
          finishSave = resolve;
        }),
    });
    renderEditor(<PayrollComponentScreen kind={kind} />);
    await user.click(screen.getByRole('button', { name: `Add ${kind}` }));
    const name = screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') });
    await user.type(name, 'Pending component');
    await user.click(screen.getByRole('combobox', { name: 'Calculation Type *' }));
    await user.click(screen.getByRole('option', { name: 'Amount Based' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount *' }), '500');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(add).toHaveBeenCalledOnce());
    expect(name).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'close' })).toBeDisabled();
    expect(screen.getByRole('button', { name: `Add ${kind}`, hidden: true })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(name).toHaveValue('Pending component');
    await act(async () => finishSave({ id: 'saved' }));
    await user.click(screen.getByRole('button', { name: `Add ${kind}` }));
    expect(screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') })).toHaveValue('');
    expect(add).toHaveBeenCalledOnce();
  });

  it('loads complete percentage options only when needed and searches later component rows', async () => {
    const user = userEvent.setup();
    const later = Array.from({ length: 205 }, (_, index) => ({
      id: `${kind}-base-${index}`,
      [`${kind}ComponentName`]: index === 204 ? 'Later calculation base' : `Base ${index}`,
    }));
    if (kind === 'earning') mocks.earningOptionItems = later;
    else mocks.deductionOptionItems = later;
    renderEditor(<PayrollComponentForm kind={kind} editData={null} handleClose={vi.fn()} />);
    expect(mocks.earningOptions.mock.calls.at(-1)?.[1].skip).toBe(true);
    if (kind === 'deduction') expect(mocks.deductionOptions.mock.calls.at(-1)?.[1].skip).toBe(true);
    await user.type(
      screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') }),
      'Percentage'
    );
    await user.click(screen.getByRole('combobox', { name: 'Calculation Type *' }));
    await user.click(screen.getByRole('option', { name: 'Percentage Based' }));
    expect(mocks.earningOptions.mock.calls.at(-1)?.[1].skip).toBe(false);
    const basis = screen.getByRole('combobox', { name: 'Calculation base *' });
    await user.type(basis, 'Later');
    expect(screen.queryByRole('option', { name: 'Base 0' })).toBeNull();
    await user.click(screen.getByRole('option', { name: 'Later calculation base' }));
    await user.type(screen.getByRole('spinbutton', { name: /^Percentage/ }), '10');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(add).toHaveBeenCalledOnce());
    expect(add.mock.calls[0][0].body).toMatchObject({
      calculationBase: 'COMPONENT',
      [`selected${kind === 'earning' ? 'Earning' : 'Deduction'}ComponentId`]: `${kind}-base-204`,
      percentage: 10,
    });
  });

  it('retains the saved calculation base and entered values after an option read fails, then retries', async () => {
    const user = userEvent.setup();
    mocks.optionsError = true;
    const editData = {
      ...row,
      calculationType: 'PERCENTAGE',
      percentage: 10,
      [`selected${kind === 'earning' ? 'Earning' : 'Deduction'}ComponentId`]: 'saved-base',
      customComponent: {
        componentName: 'Saved calculation base',
        componentOf: 'EARNING_COMPONENT',
      },
    };
    const ui = <PayrollComponentForm kind={kind} editData={editData} handleClose={vi.fn()} />;
    const view = renderEditor(ui);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load');
    expect(screen.getByRole('combobox', { name: 'Calculation base *' })).toHaveValue(
      'Saved calculation base'
    );
    const name = screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') });
    await user.clear(name);
    await user.type(name, 'Retained after read failure');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.retryOptions).toHaveBeenCalled();
    mocks.optionsError = false;
    mocks.earningOptionItems = [
      { id: 'saved-base', earningComponentName: 'Saved calculation base' },
    ];
    view.rerender(<PayrollComponentForm kind={kind} editData={editData} handleClose={vi.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(name).toHaveValue('Retained after read failure');
    expect(screen.getByRole('combobox', { name: 'Calculation base *' })).toHaveValue(
      'Saved calculation base'
    );
  });

  it('keeps an edit when cancellation is declined and clears identity after discard', async () => {
    const user = userEvent.setup();
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    vi.stubGlobal('confirm', confirm);
    renderEditor(<PayrollComponentScreen kind={kind} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const name = screen.getByRole('textbox', { name: new RegExp(`^${kind} Name`, 'i') });
    await user.clear(name);
    await user.paste('Retained edit');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(name).toHaveValue('Retained edit');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await createNew(user);
    expect(update).not.toHaveBeenCalled();
  });

  it('shows the update confirmation as a modal within embedded setup and saves once', async () => {
    const user = userEvent.setup();
    const register = vi.fn();
    const saved = vi.fn();
    renderEditor(
      <HrSetupEditorContext.Provider value={register}>
        <PayrollComponentForm kind={kind} editData={row} handleClose={saved} />
      </HrSetupEditorContext.Provider>
    );
    await waitFor(() => expect(register.mock.calls.at(-1)?.[0].save).toBeTypeOf('function'));
    await register.mock.calls.at(-1)?.[0].save();
    expect(await screen.findByRole('dialog', { name: 'Payroll Impact Preview' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save synced only' }));
    await waitFor(() => expect(saved).toHaveBeenCalledWith(null, true));
    expect(update).toHaveBeenCalledOnce();
    const payload = {
      [`${kind}ComponentName`]: `Existing ${kind}`,
      [`${kind}Type`]: 'Fixed',
      [kind === 'earning' ? 'selectedEarningComponentId' : 'selectedDeductionComponentId']: null,
      amount: 100,
      percentage: 0,
      calculationType: 'Amount',
      calculationBase: 'COMPONENT',
      description: '',
      visibleInPayslip: true,
    };
    expect(mocks.preview).toHaveBeenCalledWith({ id: row.id, body: payload });
    expect(update).toHaveBeenCalledWith({
      id: row.id,
      body: {
        ...payload,
        applyMode: 'SyncedOnly',
        effectiveMonth: '2026-10',
        previewHash: 'preview-hash',
      },
    });
    expect(add).not.toHaveBeenCalled();
  });

  it.each([
    { actions: ['View'], manage: false, remove: false },
    { actions: ['View', 'Add'], manage: true, remove: false },
    { actions: ['View', 'Delete'], manage: false, remove: true },
  ])('uses backend action grants: $actions', ({ actions, manage, remove }) => {
    renderEditor(<PayrollComponentScreen kind={kind} />, actions);
    expect(Boolean(screen.queryByRole('button', { name: `Add ${kind}` }))).toBe(manage);
    expect(Boolean(screen.queryByRole('button', { name: 'Edit' }))).toBe(manage);
    expect(Boolean(screen.queryByRole('button', { name: 'Delete' }))).toBe(remove);
    expect(add).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
