import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { FinanceInsightsProvider } from 'src/screens/finance/components/FinanceInsights';
import { render, screen, within, fireEvent, waitForElementToBeRemoved } from '@testing-library/react';

import FinanceNotificationScreen from './index';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });
const location = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
  usePathname: () => '/finance/finance-notification',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));

const eventKey = 'Finance.Receipt.Issued';
const theme = createTheme(defaultSettings);

function setup(permissions: string[]) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        user: { sub: 'staff-user' }, sessionContext: { tenantId: 'school-tenant' },
        permissions: permissions.map((name) => ({ name, isGranted: true })),
      }),
      confirmPopup: confirmReducer,
      globalState: () => ({ currentYear: null }),
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <FinanceInsightsProvider>
          <FinanceNotificationScreen />
        </FinanceInsightsProvider>
      </ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  location.search = '';
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({
      accessToken: 'finance-notification-test-token', profile: { sub: 'staff-user', tenantid: 'school-tenant' },
    })),
    http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
      userId: 'staff-user', isAdmin: true, accessibleHierarchy: [],
    })),
    http.get('*/api/finance/notifications/catalogue', () => HttpResponse.json({
      events: [{ definition: { eventKey, variables: [] } }],
      channels: [{ channel: 3, isConfigured: true }], canAccessWholeSchoolScope: true,
    })),
    http.get('*/api/finance/notifications/rules', () => HttpResponse.json({
      items: [{ eventKey, requestedScope: {}, effectiveRule: null, isInherited: false }], totalCount: 1,
    })),
    http.get('*/api/finance/notifications/templates', () => HttpResponse.json({
      totalCount: 1, items: [{
        templateId: 'template', revisionId: 'revision', templateName: 'Receipt notice', subject: 'Receipt available',
        revision: 1, isPublished: true, isCurrent: true,
      }],
    })),
  );
});

describe('Finance notification workspace', () => {
  it('displays a server-provided rule and hides configure from a viewer', async () => {
    setup(['Finance.Notification.View']);
    expect(await screen.findByText('Receipt issued')).toBeVisible();
    expect(within(screen.getByRole('row', { name: /Receipt issued/ })).getByText('Unconfigured')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Configure Receipt issued' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Delivery History' })).toHaveAttribute('href',
      '/finance/finance-notification?view=history');
  });

  it('opens a template deep link and lists published revisions returned by Finance', async () => {
    location.search = `view=templates&event=${eventKey}`;
    setup(['Finance.Notification.View']);
    expect(screen.getByRole('tab', { name: 'Templates', selected: true })).toBeVisible();
    expect(await screen.findByText('Receipt notice')).toBeVisible();
    expect(screen.getByText('Published')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'New template' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View full insights' }));
    const insights = screen.getByRole('dialog', { name: 'Notification Template Insights' });
    expect(within(insights).getByText('Matching templates')).toBeVisible();
  });

  it('opens a shared publish confirmation from the draft row actions', async () => {
    location.search = `view=templates&event=${eventKey}`;
    mswServer.use(http.get('*/api/finance/notifications/templates', () => HttpResponse.json({
      totalCount: 1, items: [{
        templateId: 'template', revisionId: 'revision', templateName: 'Receipt draft', subject: 'Receipt available',
        revision: 1, isPublished: false, isCurrent: true,
      }],
    })));

    const user = userEvent.setup();
    setup(['Finance.Notification.View', 'Finance.Notification.Add', 'Finance.Notification.Delete']);
    await user.click(await screen.findByRole('button', { name: 'More actions for Receipt draft' }));
    await user.click(screen.getByRole('menuitem', { name: 'Publish' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish Template' });
    expect(within(dialog).getByText(/Receipt draft/)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Publish Template' })).not.toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeVisible();
  });

  it('shows the reminder variables from the Finance catalogue and previews the draft', async () => {
    const reminder = 'Finance.Fee.DueSoon';
    location.search = `view=templates&event=${reminder}`;
    mswServer.use(
      http.get('*/api/finance/notifications/catalogue', () => HttpResponse.json({
        events: [{ definition: { eventKey: reminder, variables: [
          { key: 'school_name' }, { key: 'fee_due_date' }, { key: 'source_link' },
        ] } }],
        channels: [{ channel: 3, isConfigured: true }], canAccessWholeSchoolScope: true,
      })),
      http.post('*/api/finance/notifications/templates/preview', async ({ request }) => {
        const command = await request.json();
        expect(command).toMatchObject({ eventKey: reminder, subject: 'Upcoming fee', body: 'Due {{fee_due_date}}' });
        return HttpResponse.json({ isSynthetic: true, rendered: {
          isSuccess: true, subject: 'Upcoming fee', body: 'Due 15 Jan 2000',
        } });
      })
    );

    const user = userEvent.setup();
    setup(['Finance.Notification.View', 'Finance.Notification.Add']);
    await user.click(await screen.findByRole('button', { name: 'New template' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('textbox', { name: /Message/ })).toHaveAccessibleDescription(
      /\{\{school_name\}\}.*\{\{fee_due_date\}\}.*\{\{source_link\}\}/
    );
    await user.type(within(dialog).getByRole('textbox', { name: /Subject/ }), 'Upcoming fee');
    await user.click(within(dialog).getByRole('textbox', { name: /Message/ }));
    await user.paste('Due {{wrong_token}}');
    await user.click(within(dialog).getByRole('button', { name: 'Preview sample' }));
    expect(within(dialog).getByText(/\{\{wrong_token\}\} is unavailable/)).toBeVisible();
    await user.clear(within(dialog).getByRole('textbox', { name: /Message/ }));
    await user.click(within(dialog).getByRole('textbox', { name: /Message/ }));
    await user.paste('Due {{fee_due_date}}');
    await user.click(within(dialog).getByRole('button', { name: 'Preview sample' }));
    expect(await within(dialog).findByText('Due 15 Jan 2000')).toBeVisible();
  });

  it('validates the in-app limits before preview or save and lets staff correct the draft', async () => {
    location.search = `view=templates&event=${eventKey}`;
    const preview = vi.fn();
    const save = vi.fn();
    mswServer.use(
      http.post('*/api/finance/notifications/templates/preview', () => {
        preview();
        return HttpResponse.json({ isSynthetic: true, rendered: { isSuccess: false } });
      }),
      http.post('*/api/finance/notifications/templates', async ({ request }) => {
        save(await request.json());
        return HttpResponse.json({ templateId: 'new-draft', isPublished: false });
      })
    );

    const user = userEvent.setup();
    setup(['Finance.Notification.View', 'Finance.Notification.Add']);
    await user.click(await screen.findByRole('button', { name: 'New template' }));
    const dialog = within(screen.getByRole('dialog'));
    const name = dialog.getByRole('textbox', { name: /Template name/ });
    const subject = dialog.getByRole('textbox', { name: /Subject/ });
    const message = dialog.getByRole('textbox', { name: /Message/ });
    fireEvent.change(name, { target: { value: 'N'.repeat(161) } });
    fireEvent.change(subject, { target: { value: 'S'.repeat(257) } });
    fireEvent.change(message, { target: { value: 'M'.repeat(4001) } });

    await user.click(dialog.getByRole('button', { name: 'Preview sample' }));
    expect(await dialog.findByText('Use 256 characters or fewer.')).toBeVisible();
    expect(await dialog.findByText('Use 4000 characters or fewer.')).toBeVisible();
    expect(preview).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Save draft' }));
    expect(await dialog.findByText('Use 160 characters or fewer.')).toBeVisible();
    expect(save).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: ' Receipt reminder ' } });
    fireEvent.change(subject, { target: { value: ' Receipt available ' } });
    fireEvent.change(message, { target: { value: ' Open Finance to view the receipt. ' } });
    const closed = waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Save draft' }));
    await closed;
    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      eventKey, recipientKind: 'Guardian', channel: 3,
      templateName: 'Receipt reminder', subject: 'Receipt available', body: 'Open Finance to view the receipt.',
    }));
  }, 15000);
});
