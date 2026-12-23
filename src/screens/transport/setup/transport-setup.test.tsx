import { Provider } from 'react-redux';
import { vi, it, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { transportPermissions, transportVehicleSettingTasks, transportSchoolLocationPermissions } from 'src/constants/transport-menu';

import TransportSetupScreen from './index';

const push = vi.hoisted(() => vi.fn());
const getLocation = vi.hoisted(() => vi.fn());
const getVehicles = vi.hoisted(() => vi.fn());
const getYearSettings = vi.hoisted(() => vi.fn());
const uninitialized = vi.hoisted(() => ({ isError: false, isFetching: false, isUninitialized: true, refetch: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/transport/setup' }));
vi.mock('src/layouts/components/global-academic-search', () => ({ default: () => null }));
vi.mock('src/redux/transport/school-location-api', () => ({ useGetSchoolLocationQuery: getLocation }));
vi.mock('src/redux/transport/pricing-model-api', () => ({ useGetPricingModelQuery: () => uninitialized }));
vi.mock('src/redux/transport/notifications-api', () => ({
  useTransportNotificationCatalogueQuery: () => uninitialized,
  useTransportNotificationRulesQuery: () => uninitialized,
}));
vi.mock('src/redux/transport/vehicle-management/vehicleSettingsApi', () => ({
  useGetVehicleTypesQuery: getVehicles,
  useGetRequiredVehicleDocumentsQuery: getYearSettings,
  useGetServiceTypesQuery: getYearSettings,
  useGetZoneAreaOptionsQuery: getYearSettings,
}));

it('shows only permitted settings and remembers the guide position', async () => {
  getLocation.mockReturnValue({
    isError: false, isFetching: false, isUninitialized: false, refetch: vi.fn(),
    currentData: { location: { placeId: 'school', latitude: 21, longitude: 72 } },
  });
  getVehicles.mockReturnValue(uninitialized);
  getYearSettings.mockReturnValue(uninitialized);
  const store = configureStore({
    reducer: {
      auth: () => ({
        sessionContext: { accountMode: 'tenant', tenantId: 'test-tenant' }, user: { sub: 'test-user' },
        loading: false, permissionsInitialized: true,
        permissions: [transportPermissions.root, transportSchoolLocationPermissions.view]
          .map((name) => ({ name, isGranted: true })),
      }),
      globalState: () => ({ currentYear: { id: 'year' }, currentBoard: { id: 'board' }, currentMedium: { id: 'medium' } }),
    },
  });
  const storageKey = 'transport-setup:test-tenant:test-user:year:medium';
  window.localStorage.removeItem(storageKey);
  const user = userEvent.setup();
  render(<Provider store={store}><ThemeProvider theme={createTheme(defaultSettings)}><TransportSetupScreen /></ThemeProvider></Provider>);

  expect(screen.getByText('1 of 1 settings configured')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open setting' })).toHaveAttribute('href', '/transport/settings/school-location');
  expect(getLocation).toHaveBeenCalledWith('test-tenant', expect.objectContaining({ skip: false }));
  expect(getVehicles).toHaveBeenCalledWith({ academicYearId: 'year' }, expect.objectContaining({ skip: true }));
  expect(screen.queryByText('Fleet Setup')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'School Location', level: 1 })).toBeVisible();
  expect(window.localStorage.getItem(storageKey)).toBe('location');
  await user.click(screen.getByRole('button', { name: 'Save & exit' }));
  expect(push).toHaveBeenCalledWith('/transport/dashboard');
  window.localStorage.removeItem(storageKey);
});

it('reviews permitted year-scoped settings without requiring a medium', () => {
  const configured = { ...uninitialized, isUninitialized: false, currentData: [{ isActive: true }] };
  getLocation.mockReturnValue(uninitialized);
  getVehicles.mockClear();
  getVehicles.mockReturnValue(configured);
  getYearSettings.mockClear();
  getYearSettings.mockReturnValue(configured);

  const store = configureStore({
    reducer: {
      auth: () => ({
        sessionContext: { accountMode: 'tenant', tenantId: 'test-tenant' }, user: { sub: 'test-user' },
        loading: false, permissionsInitialized: true,
        permissions: [transportPermissions.root, ...transportVehicleSettingTasks.map((task) => task.viewPermission),
          `${transportPermissions.settings.zoneAreaConfiguration}.View`]
          .map((name) => ({ name, isGranted: true })),
      }),
      globalState: () => ({ currentYear: { id: 'year' }, currentBoard: null, currentMedium: null }),
    },
  });
  window.localStorage.removeItem('transport-setup:test-tenant:test-user:year:');

  render(<Provider store={store}><ThemeProvider theme={createTheme(defaultSettings)}><TransportSetupScreen /></ThemeProvider></Provider>);

  expect(screen.getByText('4 of 4 settings configured')).toBeVisible();
  expect(getVehicles).toHaveBeenCalledWith({ academicYearId: 'year' }, expect.objectContaining({ skip: false }));
  expect(getYearSettings).toHaveBeenCalledWith({ academicYearId: 'year' }, expect.objectContaining({ skip: false }));
});
