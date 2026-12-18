import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import EmployeeProfile from './employee-profile';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
  useReducedMotion: () => true,
}));
vi.mock('./work-schedule', () => ({ default: () => null }));
vi.mock('./employee-dashboard', () => ({ default: () => <div>Dashboard ready</div> }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: vi.fn() } }));

const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer,
    confirmPopup: () => ({ isChanges: false }),
    globalState: () => ({ currentYear: { id: 'year' } }),
    auth: () => ({ permissions: [] }),
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('offers retry for an unavailable profile without reporting a missing employee', async () => {
  let requests = 0;
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({ accessToken: 'synthetic-token' })),
    http.get('*/api/employees/staff', () => {
      requests += 1;
      return requests === 1
        ? HttpResponse.json({ detail: 'Unavailable' }, { status: 503 })
        : HttpResponse.json({ id: 'staff', fullName: 'Synthetic Staff', profilePicture: 'QUJD' });
    })
  );
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme({ cssVariables: true })}>
        <EmployeeProfile searchParams={{ employee: 'staff' }} setSearchParams={vi.fn()} />
      </ThemeProvider>
    </Provider>
  );
  const retry = await screen.findByRole('button', { name: /retry/i }, { timeout: 3000 });
  expect(screen.queryByText('Staff not found')).not.toBeInTheDocument();
  fireEvent.click(retry);
  expect(await screen.findByRole('heading', { name: 'Synthetic Staff Profile' })).toBeVisible();
  expect(await screen.findByText('Dashboard ready')).toBeVisible();
  expect(requests).toBe(2);
});

it.each(['dashboard', 'retiredTab'])('shows the dashboard when opening tab %s', async (tab) => {
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({ accessToken: 'synthetic-token' })),
    http.get('*/api/employees/staff', () =>
      HttpResponse.json({ id: 'staff', fullName: 'Synthetic Staff', profilePicture: 'QUJD' })
    )
  );
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme({ cssVariables: true })}>
        <EmployeeProfile searchParams={{ employee: 'staff', tab }} setSearchParams={vi.fn()} />
      </ThemeProvider>
    </Provider>
  );
  expect(await screen.findByRole('heading', { name: 'Synthetic Staff Profile' })).toBeVisible();
  expect(await screen.findByRole('tab', { name: 'Dashboard' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
});
