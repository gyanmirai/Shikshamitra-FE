import type { IColumn, IData } from 'src/components/customizabaleTable/types';

import { api } from 'src/redux/service';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { it, vi, expect } from 'vitest';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { financePermissions } from 'src/constants/finance-menu';
import { render, screen, within, waitFor } from '@testing-library/react';

import FinancePolicyTable from './FinancePolicyTable';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: IData[] }) => (
    <>
      {data.map((row) => (
        <div key={row.id}>
          <span>{row.status}</span>
          {columns.find(({ id }) => id === 'action')?.render?.(null, row)}
        </div>
      ))}
    </>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const { policies } = financePermissions;

it.each([
  ['refund', 'Refund Policy', policies.refundPolicyActions.restore],
  ['collection', 'Collection Policy', policies.collectionPolicyActions.restore],
  ['proration', 'Proration Policy', policies.prorationPolicyActions.restore],
  ['concession', 'Concession Policy', policies.concessionPolicyActions.restore],
] as const)(
  'confirms %s restoration before submitting the original request',
  async (kind, title, restorePermission) => {
    const endpoint = `*/api/finance/${kind}-policies`;
    const policy = { id: 'policy-1', policyName: 'Archived example', status: 'Archived' };
    const requests = vi.fn();
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get(endpoint, () => HttpResponse.json({ items: [policy], totalCount: 1 })),
      http.post(`${endpoint}/:id/unarchive`, ({ params }) => {
        requests(params.id);
        policy.status = 'Draft';
        return HttpResponse.json(policy);
      })
    );
    const store = configureStore({
      reducer: {
        [api.reducerPath]: api.reducer,
        globalState: (state = { currentYear: { id: 'year-1' } }) => state,
        auth: (state = { permissions: [{ name: restorePermission, isGranted: true }] }) => state,
        confirmPopup: (state = { isChanges: false }) => state,
      },
      middleware: (defaults) => defaults().concat(api.middleware),
    });
    const user = userEvent.setup();
    render(
      <Provider store={store}>
        <FinancePolicyTable policyType={kind} onAdd={vi.fn()} onEdit={vi.fn()} />
      </Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Restore' }));
    const dialog = await screen.findByRole('dialog', { name: `Restore ${title}?` });
    expect(within(dialog).getByText('Archived example')).toBeVisible();
    expect(requests).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests).not.toHaveBeenCalled();
    expect(screen.getByText('Archived')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Restore' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Restore as draft' })
    );
    expect(await screen.findByText('Draft')).toBeVisible();
    expect(requests).toHaveBeenCalledExactlyOnceWith('policy-1');
  }
);
