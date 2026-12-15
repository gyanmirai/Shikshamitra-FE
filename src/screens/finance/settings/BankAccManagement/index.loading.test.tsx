import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { financeModuleType } from 'src/redux/tagTypes';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, waitFor, fireEvent, configure } from '@testing-library/react';

import BankAccountManagement from './index';

const transport = vi.hoisted(() => ({ calls: [] as any[], fail: false, detailFail: false, detailYear: 'year', totalCount: 1, detailGate: null as Promise<void> | null, listGate: null as Promise<void> | null }));
const activityModule = vi.hoisted(() => Promise.withResolvers<void>());
const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), search: null as string | null }));
vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  usePathname: () => '/finance/settings/bank-account-management',
  useSearchParams: () => new URLSearchParams(navigation.search ?? window.location.search),
}));
vi.mock('src/redux/service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  const { tagTypes } = await import('src/redux/tagTypes');
  return {
    api: createApi({
      reducerPath: 'api',
      tagTypes,
      endpoints: () => ({}),
      baseQuery: async (args: any) => {
        transport.calls.push(args);
        if (args.url === '/bank-accounts' && transport.listGate) await transport.listGate;
        if (transport.fail)
          return { error: { status: 500, data: { detail: 'Bank list unavailable' } } };
        if (args.url === '/bank-accounts/off-page-bank' && transport.detailGate)
          await transport.detailGate;
        if (transport.detailFail && args.url === '/bank-accounts/off-page-bank') return { error: { status: 500, data: { detail: 'Selected bank unavailable' } } };
        if (args.url.startsWith('/bank-accounts/') && !args.url.endsWith('/versions')) return { data: { id: args.url.split('/').at(-1), academicYearId: transport.detailYear, bankName: 'Selected bank', maskedAccountNumber: '****9999', isActive: true } };
        return {
          data: {
            items: transport.totalCount === 0 ? [] : [
              {
                id: 'bank',
                bankName: 'School bank',
                branchName: 'Town',
                accountHolderName: 'School',
                accountType: 1,
                maskedAccountNumber: '****1234',
                isActive: true,
              },
            ],
            totalCount: transport.totalCount,
          },
        };
      },
    }),
  };
});
vi.mock('src/hooks/useAccountSettingPermissions', () => ({
  useAccountSettingPermissions: () => ({ canView: true, canAdd: true, canEdit: true }),
}));
vi.mock('src/hooks/use-finance-form-close', () => ({
  useFinanceFormClose: () => ({ handleClose: vi.fn(), confirmation: null }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/screens/finance/setup/embedding/FinanceSetupManagerHeader', () => ({
  FinanceSetupManagerHeader: ({ heading, action }: { heading: string; action?: ReactNode }) => (
    <header><h1>{heading}</h1>{action}</header>
  ),
}));
vi.mock('./Components/BankManageForm', () => ({ default: () => null }));
vi.mock('./Components/BankAccountActivityContent', async () => {
  await activityModule.promise;
  return {
    default: () => <div>Income transactions</div>,
  };
});
vi.mock('../components/AccountCategoryVersionDrawer', () => ({ default: () => null }));

beforeAll(() => {
  configure({ asyncUtilTimeout: 10000 });
});
afterAll(() => configure({ asyncUtilTimeout: 1000 }));

beforeEach(() => {
  transport.calls = [];
  transport.fail = false;
  transport.detailFail = false;
  transport.detailYear = 'year';
  transport.totalCount = 1;
  transport.detailGate = null;
  transport.listGate = null;
  navigation.replace.mockReset();
  window.history.replaceState({}, '', '/finance/settings/bank-account-management');
});
function show(yearId = 'year') {
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      globalState: (
        state: { currentYear: { id: string } } | undefined,
        action: { type: string; payload?: string }
      ) =>
        action.type === 'changeYear'
          ? { currentYear: { id: action.payload || '' } }
          : (state ?? { currentYear: { id: yearId } }),
      confirmPopup: () => ({ isChanges: false }),
      auth: () => ({ permissions: [] }),
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  const view = render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BankAccountManagement />
      </ThemeProvider>
    </Provider>
  );
  return { ...view, store };
}
it('does not navigate the route when the academic year hydrates', async () => {
  const { store } = show('');
  act(() => {
    store.dispatch({ type: 'changeYear', payload: 'year' });
  });
  await screen.findByText('School bank');
  expect(navigation.replace).not.toHaveBeenCalled();
});
it('opens the drawer while its activity module loads and keeps the list mounted', async () => {
  show();
  const row = await screen.findByRole('row', { name: 'View activity' });
  row.focus();
  fireEvent.click(row);
  try {
    const drawer = screen.getByRole('dialog', { name: 'School bank' });
    expect(drawer).toContainElement(screen.getByRole('status', { name: 'Loading bank activity' }));
    expect(row).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  } finally {
    await act(async () => {
      activityModule.resolve();
      await import('./Components/BankAccountActivityContent');
    });
  }
  await screen.findByText('Income transactions');
  fireEvent.click(screen.getByRole('button', { name: 'Close School bank' }));
  expect(new URLSearchParams(window.location.search).has('bankActivity')).toBe(false);
  expect(screen.queryByRole('dialog', { name: 'School bank' })).not.toBeInTheDocument();
  expect(row).toHaveFocus();
});
it('settles the real bank table after the initial request without repeated requests', async () => {
  show();
  await screen.findByText('School bank');
  await waitFor(() => expect(screen.getByText('1–1 of 1')).toBeVisible());
  expect(transport.calls.filter((call) => call.url === '/bank-accounts')).toHaveLength(1);
  expect(transport.calls[0].timeout).toBe(30000);
});
it('refreshes the account list with skeleton rows and no horizontal progress bar', async () => {
  const { store, container } = show();
  await screen.findByText('School bank');
  const pending = Promise.withResolvers<void>();
  transport.listGate = pending.promise;
  act(() => {
    store.dispatch(api.util.invalidateTags([financeModuleType.bankAccount]));
  });
  try {
    await waitFor(() =>
      expect(screen.getByRole('table', { name: 'Bank Accounts table' })).toHaveAttribute(
        'aria-busy',
        'true'
      )
    );
    expect(container.querySelector('tbody .MuiSkeleton-root')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  } finally {
    await act(async () => pending.resolve());
  }
  expect(await screen.findByText('School bank')).toBeVisible();
});
it('shows a failed request with Retry rather than the no-accounts message', async () => {
  transport.fail = true;
  show();
  await screen.findByText('Bank list unavailable');
  expect(screen.queryByText('No bank accounts yet')).not.toBeInTheDocument();
  transport.fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('School bank');
  expect(transport.calls.filter((call) => call.url === '/bank-accounts')).toHaveLength(2);
});
it('opens the create dialog through the add button on an empty bank list', async () => {
  transport.totalCount = 0;
  show();
  expect(await screen.findByText('No bank accounts yet')).toBeVisible();
  const emptyAction = screen.getByRole('button', { name: 'Add Bank Account' });
  expect(emptyAction).toHaveClass('MuiButton-contained', 'MuiButton-sizeSmall');
  fireEvent.click(emptyAction);
  expect(screen.getByRole('dialog', { name: 'Add Bank Account' })).toBeVisible();
});
it('waits for academic context without reporting an empty bank list', () => {
  show('');
  expect(screen.getByText(/Select an academic year to load bank accounts/)).toBeVisible();
  expect(screen.queryByText('No bank accounts yet')).not.toBeInTheDocument();
  expect(transport.calls).toHaveLength(0);
});

it('restores a bank selected directly outside the current list page and clears it on year change', async () => {
  window.history.replaceState({}, '', '/finance/settings/bank-account-management?bankActivity=off-page-bank');
  const { store } = show();
  await screen.findByRole('dialog', { name: 'Selected bank' });
  expect(transport.calls.filter((call) => call.url === '/bank-accounts/off-page-bank')).toHaveLength(1);
  act(() => { store.dispatch({ type: 'changeYear', payload: 'new-year' }); });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(new URLSearchParams(window.location.search).has('bankActivity')).toBe(false);
});

it('closes a restored drawer when the return entry has App Router history state', async () => {
  const replaceState = window.history.replaceState.bind(window.history);
  replaceState({ __NA: true }, '', '?bankActivity=bank&bankListSearch=school&bankActivityTab=credit');
  navigation.search = window.location.search;
  // Next updates its search snapshot only for application writes to the native History API.
  const replace = vi.spyOn(window.history, 'replaceState').mockImplementation((state, title, href) => {
    const internalWrite = state?.__NA || state?._N;
    replaceState(internalWrite ? state : { ...state, __NA: true }, title, href);
    if (!internalWrite) navigation.search = window.location.search;
  });
  try {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Close School bank' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const params = new URLSearchParams(window.location.search);
    expect(params.has('bankActivity')).toBe(false);
    expect(params.get('bankListSearch')).toBe('school');
    expect(params.get('bankActivityTab')).toBe('credit');
  } finally {
    replace.mockRestore();
    navigation.search = null;
  }
});

it('can close a saved selection with Escape while its lookup is pending', async () => {
  window.history.replaceState({}, '', '?bankActivity=off-page-bank');
  const pending = Promise.withResolvers<void>();
  transport.detailGate = pending.promise;
  show();
  const drawer = screen.getByRole('dialog', { name: 'Bank Activity' });
  expect(drawer).toContainElement(screen.getByRole('status', { name: 'Loading bank activity' }));
  fireEvent.keyDown(drawer, { key: 'Escape' });
  expect(new URLSearchParams(window.location.search).has('bankActivity')).toBe(false);
  await act(async () => pending.resolve());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('retries a failed saved bank request and preserves a later list page with the unchanged search', async () => {
  window.history.replaceState({}, '', '/finance/settings/bank-account-management?bankActivity=off-page-bank&bankListSearch=school&bankListPage=2');
  transport.totalCount = 100;
  transport.detailFail = true;
  show();
  const error = await screen.findByText('Unable to load the selected bank account.');
  expect(screen.getByRole('dialog', { name: 'Bank Activity' })).toContainElement(error);
  transport.detailFail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('dialog', { name: 'Selected bank' });
  expect(new URLSearchParams(window.location.search).get('bankListSearch')).toBe('school');
  expect(new URLSearchParams(window.location.search).get('bankListPage')).toBe('2');
  expect(transport.calls.filter((call) => call.url === '/bank-accounts').every((call) => call.params.page === 2)).toBe(true);
  expect(navigation.replace).not.toHaveBeenCalled();
  expect(transport.calls.filter((call) => call.url === '/bank-accounts/off-page-bank')).toHaveLength(2);
});
it('clears a saved bank from a different academic year without opening its activity', async () => {
  window.history.replaceState({}, '', '/finance/settings/bank-account-management?bankActivity=off-page-bank');
  transport.detailYear = 'different-year';
  show();
  await screen.findByText('The selected bank account is unavailable in the current academic year.');
  expect(screen.queryByText('Income transactions')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close bank activity' }));
  expect(new URLSearchParams(window.location.search).has('bankActivity')).toBe(false);
  expect(screen.queryByText('The selected bank account is unavailable in the current academic year.')).not.toBeInTheDocument();
});
