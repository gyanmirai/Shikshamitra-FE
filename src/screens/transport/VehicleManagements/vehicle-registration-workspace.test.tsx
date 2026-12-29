import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { screen, render, within, fireEvent } from '@testing-library/react';
import { transportPermissions, registerVehiclePermission } from 'src/constants/transport-menu';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import VehicleManagement from './index';

import type { IVehicleData } from './Components/type';

const { loadDetails, loadRouteHistory, loadDocuments } = vi.hoisted(() => ({
  loadDetails: vi.fn(),
  loadRouteHistory: vi.fn(),
  loadDocuments: vi.fn(),
}));
const savedVehicle = { id: 'vehicle-1', registrationNo: 'GJ01AB0123' } as IVehicleData;
const document = {
  id: '',
  requiredDocumentId: 'insurance',
  name: 'Insurance copy',
  status: 'Pending',
  isRequired: true,
};
const theme = createTheme(defaultSettings);
let linkedVehicle = '';
const replaceRoute = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceRoute }),
  usePathname: () => '/transport/vehicle-management',
  useSearchParams: () => new URLSearchParams(linkedVehicle),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({
    heading,
    action,
    isBack,
    onBack,
  }: {
    heading: string;
    action?: ReactNode;
    isBack: boolean;
    onBack: () => void;
  }) => (
    <header>
      <h1>{heading}</h1>
      {isBack && (
        <button type="button" onClick={onBack}>
          Back
        </button>
      )}
      {action}
    </header>
  ),
}));
vi.mock('src/redux/tenant/tenantApi', () => ({ useGetTenantByIdQuery: () => ({}) }));
vi.mock('src/redux/transport/vehicle-management/vehicle-management-api', () => ({
  useGetVehicleManagementDataQuery: () => ({
    data: { data: [{ ...savedVehicle, regNo: savedVehicle.registrationNo, vehicleType: 'Bus' }] },
  }),
  useGetVehicleDetailsQuery: loadDetails,
  useGetRouteHistoryQuery: loadRouteHistory,
  useGetDriverHistoryQuery: () => ({ currentData: { data: [] } }),
  useGetMaintenanceRecordsQuery: () => ({ currentData: { data: [] } }),
  useGetVehicleDocumentsQuery: loadDocuments,
  useLazyDownloadVehicleDocumentQuery: () => [vi.fn(), {}],
  useUploadVehicleDocumentMutation: () => [vi.fn(), {}],
  useUpdateVehicleDocumentMutation: () => [vi.fn(), {}],
}));
vi.mock('./Components/AddMaintenanceForm', () => ({
  default: ({ vehicleId }: { vehicleId: string }) => <div>Maintenance for {vehicleId}</div>,
}));
vi.mock('./Components/VehicleChangeStatus', () => ({
  default: ({ vehicleId }: { vehicleId: string }) => <div>Status for {vehicleId}</div>,
}));
vi.mock('./VehicleFormComponent/register-vehicle-drawer', () => ({
  RegisterVehicleDrawer: ({
    editVehicle,
    initialStep,
    onFinish,
  }: {
    editVehicle?: IVehicleData;
    initialStep?: number;
    onFinish: () => void;
  }) => (
    <div role="dialog">
      {editVehicle && <span>{editVehicle.registrationNo}</span>}
      <span>Initial step {initialStep ?? 0}</span>
      <button type="button" onClick={onFinish}>
        Finish
      </button>
    </div>
  ),
}));
function openFleet(isGranted = true, canManage = true) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        permissions: [
          { name: transportPermissions.vehicleManagement, isGranted: canManage },
          { name: registerVehiclePermission, isGranted },
        ],
      }),
      confirmPopup: () => ({ isChanges: false }),
      globalState: () => ({ currentYear: { id: 'year-1' } }),
    },
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider>
          <VehicleManagement />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  linkedVehicle = '';
  loadDetails.mockReturnValue({ currentData: savedVehicle });
  loadRouteHistory.mockReturnValue({
    currentData: {
      data: [
        {
          id: 'assignment-1',
          routeName: 'North Route',
          effectiveFrom: '2026-01-10T00:00:00Z',
          isCurrent: true,
        },
      ],
    },
  });
  loadDocuments.mockReturnValue({ currentData: [document] });
});

it('opens the linked vehicle document section and clears the dashboard link on close', () => {
  linkedVehicle = 'vehicleId=vehicle-1&section=documents';
  openFleet();
  const view = within(screen.getByRole('dialog', { name: 'View Vehicle' }));
  expect(view.getByText(savedVehicle.registrationNo)).toBeVisible();
  expect(view.getByRole('table', { name: 'Vehicle documents table' })).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: 'Close Vehicle View' }));
  expect(replaceRoute).toHaveBeenCalledWith('/transport/vehicle-management', { scroll: false });
});

const getVehicleRow = () =>
  screen.getByRole('row', { name: `View vehicle ${savedVehicle.registrationNo}` });

it('returns to the fleet after registration finishes', () => {
  openFleet();
  fireEvent.click(screen.getByRole('button', { name: 'Register Vehicle' }));
  expect(getVehicleRow()).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Vehicle Management' })).toBeVisible();
  expect(getVehicleRow()).toBeVisible();
  expect(loadRouteHistory).not.toHaveBeenCalled();
});

it('opens the same drawer with the saved vehicle when editing from the fleet', () => {
  openFleet();
  fireEvent.click(within(getVehicleRow()).getByRole('button', { name: /^Edit vehicle / }));
  expect(within(screen.getByRole('dialog')).getByText(savedVehicle.registrationNo)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(getVehicleRow()).toBeVisible();
});

it('opens the dashboard register action and clears the navigation request on completion', () => {
  linkedVehicle = 'register=1';
  openFleet();
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(screen.getByText('Initial step 0')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  expect(replaceRoute).toHaveBeenCalledWith('/transport/vehicle-management', { scroll: false });
});

it('opens the existing compliance editor directly from a permitted task', () => {
  linkedVehicle = 'vehicleId=vehicle-1&section=compliance&action=edit';
  openFleet();
  expect(screen.getByText('Initial step 2')).toBeVisible();
  expect(screen.queryByRole('dialog', { name: 'View Vehicle' })).not.toBeInTheDocument();
  expect(loadDetails).toHaveBeenCalledWith(
    { vehicleId: 'vehicle-1', academicYearId: 'year-1' },
    expect.objectContaining({ skip: false })
  );
});

it('opens maintenance for the exact vehicle from the dashboard task', () => {
  linkedVehicle = 'vehicleId=vehicle-1&section=maintenance&action=maintenance';
  openFleet();
  expect(within(screen.getByRole('dialog')).getByText('Maintenance for vehicle-1')).toBeVisible();
  expect(screen.queryByRole('dialog', { name: 'View Vehicle' })).not.toBeInTheDocument();
});

it('opens a read-only vehicle dialog from a row and restores focus on close', () => {
  openFleet();
  const row = getVehicleRow();
  expect(within(row).queryByRole('button', { name: /^View vehicle/ })).not.toBeInTheDocument();
  fireEvent.click(within(row).getByText(savedVehicle.registrationNo));
  const view = within(screen.getByRole('dialog', { name: 'View Vehicle' }));
  expect(view.getByText(savedVehicle.registrationNo)).toBeVisible();
  expect(view.getByRole('button', { name: 'Collapse Vehicle Identification' })).toBeVisible();
  expect(view.queryByRole('tab')).not.toBeInTheDocument();
  expect(loadRouteHistory).not.toHaveBeenCalled();
  expect(loadDocuments).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole('button', { name: 'Close Vehicle View' }));
  expect(screen.queryByRole('dialog', { name: 'View Vehicle' })).not.toBeInTheDocument();
  expect(getVehicleRow()).toHaveFocus();
});

it('loads the route assignment history on demand and displays the saved dates and status', () => {
  openFleet();
  fireEvent.keyDown(getVehicleRow(), { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Expand Route History' }));

  const table = within(screen.getByRole('dialog', { name: 'View Vehicle' })).getByRole('table');
  expect(within(table).getByText('North Route')).toBeVisible();
  expect(within(table).getByText('10-01-2026')).toBeVisible();
  expect(within(table).getByText('Current')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Expand Driver and Attendant History' })).toBeVisible();
});

it('shows saved Documents and Compliance in View without edit controls', () => {
  openFleet(false);
  fireEvent.keyDown(getVehicleRow(), { key: ' ' });
  fireEvent.click(screen.getByRole('button', { name: 'Expand Documents' }));
  const table = screen.getByRole('table', { name: 'Vehicle documents table' });
  expect(within(table).getByRole('columnheader', { name: 'Status' })).toBeVisible();
  expect(within(table).getByText('Pending')).toBeVisible();
  expect(within(table).queryByRole('button', { name: 'Upload Insurance copy' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Compliance' }));
  expect(screen.getByRole('heading', { name: 'Insurance' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Add compliance details' })).toBeNull();
});

it('shows three direct actions without overflow and keeps maintenance separate from View', async () => {
  openFleet();
  const actions = within(getVehicleRow()).getAllByRole('button');
  expect(actions).toHaveLength(3);
  expect(actions[0]).toHaveAccessibleName(/^Edit vehicle /);
  expect(actions[1]).toHaveAccessibleName(/^Add maintenance record for /);
  expect(actions[2]).toHaveAccessibleName(/^Change status for /);
  fireEvent.click(actions[1]);
  expect(within(screen.getByRole('dialog')).getByText('Maintenance for vehicle-1')).toBeVisible();
  expect(screen.queryByRole('dialog', { name: 'View Vehicle' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'close' }));
  fireEvent.click(await screen.findByRole('button', { name: /^Change status for / }));
  expect(within(screen.getByRole('dialog')).getByText('Status for vehicle-1')).toBeVisible();
});

it('omits write actions without the vehicle management permission', () => {
  openFleet(false, false);
  expect(within(getVehicleRow()).queryByRole('button')).toBeNull();
});

it('keeps the fleet available when vehicle registration is denied', () => {
  openFleet(false);
  expect(getVehicleRow()).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Register Vehicle' })).toBeNull();
});
