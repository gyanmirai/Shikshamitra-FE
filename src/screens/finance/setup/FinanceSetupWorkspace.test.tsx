import type { SetupFlowShellProps } from 'src/components/setup-flow';
import type { FinanceSetupState } from 'src/redux/finance/setup/types';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import FinanceSetupWorkspace from './FinanceSetupWorkspace';
import { useFinanceSetupEmbedding } from './embedding/FinanceSetupEmbeddingProvider';

const mocks = vi.hoisted(() => ({
  search: '',
  save: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  refetch: vi.fn(),
  shell: vi.fn<(props: SetupFlowShellProps) => void>(),
  query: {} as {
    currentData?: FinanceSetupState;
    data?: FinanceSetupState;
    isFetching: boolean;
    isError: boolean;
    isUninitialized: boolean;
    refetch: () => unknown;
  },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('src/redux/finance/setup/api', () => ({
  useFinanceSetupStateQuery: () => mocks.query,
  useSaveFinanceSetupProgressMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock('./FinanceSetupManager', () => ({
  default: function MockFinanceManager({ setting }: { setting: string }) {
    const embedding = useFinanceSetupEmbedding();
    return (
      <div>
        <span>Inline manager: {setting}</span>
        <button type="button" onClick={() => embedding.setEditorOpen?.(true)}>
          Open native editor
        </button>
        <button type="button" onClick={() => embedding.setEditorOpen?.(false)}>
          Close native editor
        </button>
        <input aria-label="Native draft" />
      </div>
    );
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/setup-flow', () => ({
  SetupFlowShell: (shell: SetupFlowShellProps) => {
    mocks.shell(shell);
    return (
      <>
        <main>{shell.children}</main>
        <footer>{shell.footer}</footer>
      </>
    );
  },
}));
vi.mock('src/layouts/components/global-academic-search', () => ({
  default: () => <div>Selected academic year</div>,
}));

const state: FinanceSetupState = {
  academicYearId: 'year-a',
  concurrencyStamp: 'v1',
  currentStageKey: 'accounts',
  currentSettingKey: 'income-categories',
  deferredSettingKeys: [],
  reviewedAt: null,
  settings: [
    { key: 'income-categories', canView: true, canManage: true, configurationState: 'empty' },
    { key: 'expense-categories', canView: true, canManage: true, configurationState: 'empty' },
  ],
};
const props = {
  scope: { tenantCacheKey: 'tenant:user', academicYearId: 'year-a' },
  returnTo: '/finance/dashboard',
  permissions: [
    { name: 'Finance.Accounts.Settings.IncomeCategory.View', isGranted: true },
    { name: 'Finance.Accounts.Settings.ExpenseCategory.View', isGranted: true },
  ],
};
const theme = createTheme(defaultSettings);
const store = configureStore({ reducer: { confirmPopup } });
function renderGuide(input: React.ComponentProps<typeof FinanceSetupWorkspace>) {
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <FinanceSetupWorkspace {...input} />
      </ThemeProvider>
    </Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = '';
  mocks.query = {
    currentData: state,
    data: state,
    isFetching: false,
    isError: false,
    isUninitialized: false,
    refetch: mocks.refetch,
  };
  mocks.save.mockReturnValue({ unwrap: () => Promise.resolve(state) });
});

describe('Finance setup guide', () => {
  it('starts at accounts and embeds the existing Finance manager instead of an outbound form link', () => {
    renderGuide(props);
    expect(screen.getByRole('heading', { level: 1, name: 'Accounts Setup' })).toBeVisible();
    expect(screen.getByRole('tabpanel', { name: 'Income Categories' })).toBeVisible();
    expect(screen.getByText('Inline manager: income-categories')).toBeVisible();
    expect(screen.queryByRole('link', { name: /Open Income Categories/ })).not.toBeInTheDocument();
    expect(document.getElementById('finance-setup-tab-expense-categories')).toHaveAttribute(
      'href',
      '/finance/setup?guideYear=year-a&stage=accounts&setting=expense-categories'
    );
    expect(mocks.shell.mock.lastCall?.[0]).toMatchObject({
      activeTaskKey: 'income-categories',
      tasks: [
        { key: 'income-categories', state: 'pending', statusLabel: 'Needs setup' },
        {
          key: 'expense-categories',
          state: 'pending',
          href: '/finance/setup?guideYear=year-a&stage=accounts&setting=expense-categories',
        },
      ],
    });
    expect(screen.queryByText('Academic Year Setup')).not.toBeInTheDocument();
  });
  it('does not render a setting action after its View permission has been revoked', () => {
    renderGuide({ ...props, permissions: props.permissions.slice(1) });
    expect(document.getElementById('finance-setup-tab-income-categories')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open Income Categories/ })).not.toBeInTheDocument();
    expect(screen.getByRole('tabpanel', { name: 'Expense Categories' })).toBeVisible();
    expect(mocks.shell.mock.lastCall?.[0].tasks).toEqual([
      expect.objectContaining({ key: 'expense-categories' }),
    ]);
  });
  it('does not show the previous year configuration while the current year loads', () => {
    mocks.query = { ...mocks.query, currentData: undefined, data: state, isFetching: true };
    renderGuide({ ...props, scope: { ...props.scope, academicYearId: 'year-b' } });
    expect(screen.queryByText('Active configuration available')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open Income Categories/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save progress' })).toBeDisabled();
    expect(mocks.shell.mock.lastCall?.[0].tasks).toEqual([]);
  });
  it('blocks guide navigation until the native editor closes', () => {
    renderGuide(props);
    fireEvent.click(screen.getByRole('button', { name: 'Open native editor' }));
    expect(screen.getByRole('button', { name: 'Save & continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Exit setup' })).toBeDisabled();
    expect(document.getElementById('finance-setup-tab-expense-categories')).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    mocks.shell.mock.lastCall?.[0].onTask?.('expense-categories');
    expect(mocks.shell.mock.lastCall?.[0].disabled).toBe(true);
    expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close native editor' }));
    expect(screen.getByRole('button', { name: 'Save & continue' })).toBeEnabled();
  });
  it('persists a selected sidebar task through the scoped guide progress callback', async () => {
    renderGuide(props);
    await act(async () => {
      mocks.shell.mock.lastCall?.[0].onTask?.('expense-categories');
    });
    expect(mocks.save).toHaveBeenCalledWith({
      scope: props.scope,
      progress: {
        concurrencyStamp: 'v1',
        currentStageKey: 'accounts',
        currentSettingKey: 'expense-categories',
        deferredSettingKeys: [],
        finishReview: false,
      },
    });
    expect(mocks.push).toHaveBeenCalledWith(
      '/finance/setup?guideYear=year-a&stage=accounts&setting=expense-categories',
      { scroll: false }
    );
  });
  it('keeps the native draft mounted during background configuration checks and errors', () => {
    const view = renderGuide(props);
    const input = screen.getByRole('textbox', { name: 'Native draft' });
    fireEvent.change(input, { target: { value: 'Unsubmitted draft' } });
    mocks.query = { ...mocks.query, isFetching: true };
    view.rerender(
      <Provider store={store}>
        <ThemeProvider theme={theme}>
          <FinanceSetupWorkspace {...props} />
        </ThemeProvider>
      </Provider>
    );
    expect(screen.getByRole('textbox', { name: 'Native draft' })).toBe(input);
    expect(input).toHaveValue('Unsubmitted draft');
    expect(mocks.shell.mock.lastCall?.[0].tasks?.map((task) => task.state)).toEqual([
      undefined,
      undefined,
    ]);
    mocks.query = { ...mocks.query, isFetching: false, isError: true };
    view.rerender(
      <Provider store={store}>
        <ThemeProvider theme={theme}>
          <FinanceSetupWorkspace {...props} />
        </ThemeProvider>
      </Provider>
    );
    expect(screen.getByRole('textbox', { name: 'Native draft' })).toBe(input);
    expect(input).toHaveValue('Unsubmitted draft');
    expect(mocks.shell.mock.lastCall?.[0].tasks?.map((task) => task.state)).toEqual([
      'unavailable',
      'unavailable',
    ]);
  });
  it('preserves needs-setup status after deferral and persists the next position', async () => {
    renderGuide(props);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Do this later' }));
    });
    expect(mocks.save).toHaveBeenCalledWith({
      scope: props.scope,
      progress: {
        concurrencyStamp: 'v1',
        currentStageKey: 'accounts',
        currentSettingKey: 'expense-categories',
        deferredSettingKeys: ['income-categories'],
        finishReview: false,
      },
    });
  });
  it('offers retry and exit after a failed status check without showing stale readiness', () => {
    mocks.query = {
      ...mocks.query,
      currentData: {
        ...state,
        settings: state.settings.map((item) => ({ ...item, configurationState: 'configured' })),
      },
      isError: true,
    };
    renderGuide(props);
    expect(screen.queryByText('Active configuration available')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Exit setup' }));
    expect(mocks.push).toHaveBeenCalledWith('/finance/dashboard');
  });
  it('saves the review and exits to the same destination as Save & exit', async () => {
    mocks.search = 'stage=review';
    renderGuide(props);
    expect(
      screen.getByText(/does not assign fees, collect money or approve requests/)
    ).toBeVisible();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Finish review' }));
    });
    expect(mocks.save.mock.calls[0][0].progress).toMatchObject({
      currentStageKey: 'review',
      currentSettingKey: null,
      finishReview: true,
    });
    expect(mocks.push).toHaveBeenCalledWith(props.returnTo);
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it('stays on the review step if finishing fails', async () => {
    mocks.search = 'stage=review';
    mocks.save.mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('Save failed')) });
    renderGuide(props);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Finish review' }));
    });
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByText(/Progress could not be saved/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Finish review' })).toBeEnabled();
  });
});
