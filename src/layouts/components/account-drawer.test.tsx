import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { AccountDrawer } from './account-drawer';

const profile = { name: 'Admin', role: 'admin', tenantid: 'school', sub: 'one' };
const checkAccess = vi.hoisted(() => vi.fn());
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: { profile } }) }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('./account-dialogs', () => ({ AccountDialogs: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  return {
    api: createApi({
      endpoints: () => ({}),
      baseQuery: ({ expectedSessionOwner }) => checkAccess(expectedSessionOwner),
    }),
  };
});

it('rechecks cached admin links, hides failed results and isolates the next account', async () => {
  const auth = { sessionContext: { accountMode: 'tenant' }, permissionsInitialized: true };
  const store = configureStore({
    reducer: { auth: () => auth, [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const menu = () => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AccountDrawer />
      </ThemeProvider>
    </Provider>
  );
  const pending = Promise.withResolvers<unknown>();
  const retry = Promise.withResolvers<unknown>();
  checkAccess
    .mockResolvedValueOnce({ data: { attendance: true, payslips: true } })
    .mockReturnValueOnce(pending.promise)
    .mockReturnValueOnce(retry.promise)
    .mockResolvedValueOnce({ data: { attendance: false, payslips: false } });

  const { rerender } = render(menu());
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Account menu for Admin' }));
  open();
  await screen.findByText('My payslips');
  fireEvent.click(screen.getByRole('button', { name: 'Close account menu' }));
  await waitFor(() => expect(screen.queryByText('My payslips')).toBeNull());
  open();
  await waitFor(() => expect(checkAccess).toHaveBeenCalledTimes(2));
  expect(screen.getByText('My attendance')).toBeVisible();
  expect(screen.getByText('My payslips')).toBeVisible();

  pending.resolve({ error: { status: 503 } });
  const retryAction = await screen.findByText('Retry staff access check');
  expect(screen.queryByText('My payslips')).toBeNull();
  fireEvent.click(retryAction);
  await screen.findByText('Checking staff access...');
  expect(screen.queryByText('My attendance')).toBeNull();
  retry.resolve({ data: { attendance: true, payslips: false } });
  await screen.findByText('My attendance');
  expect(screen.queryByText('My payslips')).toBeNull();

  profile.sub = 'two';
  rerender(menu());
  expect(screen.queryByText('My attendance')).toBeNull();
  await waitFor(() => expect(checkAccess).toHaveBeenLastCalledWith('school:two'));
});
