import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';

import ApplyLeave from './apply-leave';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? children : null),
}));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/send-instant-notification-dialog', () => ({ default: () => null }));
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ byId: new Map() }),
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('./leave-calender', () => ({ default: () => null, LeaveRequestForm: () => null }));
vi.mock('./leave-request-form', () => ({ default: () => <div>Self leave form</div> }));

it.each([200, 403])(
  'waits for current self-service access before opening a requested dialog (%s)',
  async (status) => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const calls = vi.fn();
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/leave-management/my', async () => {
        calls();
        await gate;
        return status === 200
          ? HttpResponse.json({ items: [], totalCount: 0 })
          : HttpResponse.json({ error: { code: 'HR:Leave:020006' } }, { status });
      })
    );
    const store = configureStore({
      reducer: {
        [api.reducerPath]: api.reducer,
        auth: () => ({ employee: null }),
        confirmPopup: confirmPopupReducer,
        globalState: () => ({ currentYear: { id: 'year' } }),
      },
      middleware: (defaults) => defaults().concat(api.middleware),
    });
    const rendered = render(
      <Provider store={store}>
        <ApplyLeave mode="self" showBreadcrumbs={false} openCreateOnMount />
      </Provider>
    );
    try {
      await waitFor(() => expect(calls).toHaveBeenCalledOnce());
      expect(screen.queryByText('Self leave form')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Apply Leave' })).toBeDisabled();
      finish();
      if (status === 200) {
        expect(await screen.findByText('Self leave form')).toBeVisible();
      } else {
        expect(await screen.findByRole('alert')).toHaveTextContent(/Contact HR/);
        expect(screen.queryByText('Self leave form')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Apply Leave' })).not.toBeInTheDocument();
      }
    } finally {
      finish();
      rendered.unmount();
      store.dispatch(api.util.resetApiState());
    }
  }
);
