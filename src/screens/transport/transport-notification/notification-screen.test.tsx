import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';

import TransportNotificationScreen from './transport-notification-screen';
import { transportNotificationEvents, transportNotificationRecipient, transportNotificationRecipientLabel } from './notification-workspace';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });
const location = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
  usePathname: () => '/transport/transport-notification',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));

const eventKey = 'Transport.Route.DriverAssigned';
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
        <TransportNotificationScreen />
      </ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  location.search = '';
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({
      accessToken: 'transport-notification-test-token', profile: { sub: 'staff-user', tenantid: 'school-tenant' },
    })),
    http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
      userId: 'staff-user', isAdmin: true, accessibleHierarchy: [],
    })),
    http.get('*/api/transport/notifications/catalogue', () => HttpResponse.json({
      events: [{ definition: { eventKey, variables: [] } }],
      channels: [{ channel: 3, isConfigured: true }], canAccessWholeSchoolScope: true,
    })),
    http.get('*/api/transport/notifications/rules', () => HttpResponse.json({
      items: [{ eventKey, requestedScope: {}, effectiveRule: null, isInherited: false }], totalCount: 1,
    })),
    http.get('*/api/transport/notifications/templates', () => HttpResponse.json({
      totalCount: 1, items: [{
        templateId: 'template', revisionId: 'revision', templateName: 'Driver notice', subject: 'Route assigned',
        revision: 1, isPublished: true, isCurrent: true,
      }],
    })),
  );
});

describe('Transport notification workspace', () => {
  it('provides the full catalogue with event-specific recipient labels', () => {
    expect(transportNotificationEvents).toHaveLength(27);
    expect(transportNotificationRecipient('Transport.Vehicle.ComplianceExpiring')).toBe('TransportOffice');
    expect(transportNotificationRecipientLabel('Transport.Route.ConductorAssigned')).toBe('Assigned conductor');
    expect(transportNotificationRecipientLabel('Transport.Attendance.Boarded')).toBe('Primary guardian');
    expect(transportNotificationRecipientLabel('Transport.Staff.Added')).toBe('Transport staff member');
  });
  it('displays a server-provided rule and hides configure from a viewer', async () => {
    setup(['Transport.Notification.View']);
    expect(await screen.findByText('Driver assigned to route')).toBeVisible();
    expect(screen.getByText('Assigned driver')).toBeVisible();
    expect(within(screen.getByRole('row', { name: /Driver assigned to route/ })).getByText('Unconfigured')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Configure Driver assigned to route' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Delivery History' })).toHaveAttribute('href',
      '/transport/transport-notification?view=history');
  });

  it('opens a template deep link and lists published revisions returned by Transport', async () => {
    location.search = `view=templates&event=${eventKey}`;
    setup(['Transport.Notification.View']);
    expect(screen.getByRole('tab', { name: 'Templates', selected: true })).toBeVisible();
    expect(await screen.findByText('Driver notice')).toBeVisible();
    expect(screen.getByText('Published')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'New template' })).not.toBeInTheDocument();
  });

});
