import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import VehicleViewDetails from './index';
import { VehicleStatusType } from '../Components/type';

import type { IVehicleData } from '../Components/type';

const useGetVehicleDetailsQuery = vi.hoisted(() => vi.fn());
const theme = createTheme(defaultSettings);

vi.mock('src/redux/transport/vehicle-management/vehicle-management-api', () => ({
  useGetVehicleDetailsQuery,
  useGetVehicleDocumentsQuery: () => ({ currentData: [] }),
}));

it('shows the request state and retries a failed vehicle details query', () => {
  const refetch = vi.fn();
  useGetVehicleDetailsQuery.mockReturnValue({ isFetching: true, refetch });
  const vehicle = { id: 'vehicle-1', registrationNo: 'MH12AB1234' } as IVehicleData;
  const { rerender } = renderWithTransportYear(
    <ThemeProvider theme={theme}>
      <VehicleViewDetails vehicleId={vehicle.id} academicYearId="year-1" onClose={vi.fn()} />
    </ThemeProvider>
  );

  expect(screen.getByRole('status', { name: 'Loading vehicle details' })).toBeVisible();
  expect(screen.queryByText('Active')).not.toBeInTheDocument();

  useGetVehicleDetailsQuery.mockReturnValue({ isError: true, refetch });
  rerender(
    <ThemeProvider theme={theme}>
      <VehicleViewDetails vehicleId={vehicle.id} academicYearId="year-1" onClose={vi.fn()} />
    </ThemeProvider>
  );

  expect(screen.getByRole('alert')).toHaveTextContent('Vehicle details could not be loaded');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('displays saved identifiers, ownership, and actual status', () => {
  const vehicle: IVehicleData = {
    id: 'vehicle-1',
    registrationNo: 'MH12AB1234',
    vehicleNo: 'BUS-07',
    schoolAssignedNo: '42',
    vehicleType: 'Bus',
    seatingCapacity: 36,
    model: '',
    yearOfManufacture: '',
    vehicleColor: '',
    status: VehicleStatusType.Inactive,
    ownershipType: 'ThirdParty',
    transportProviderName: 'City Bus Service',
    registeredOwnerName: 'Meera Shah',
    owner: 'A.B. Transport & Co.',
  };
  useGetVehicleDetailsQuery.mockReturnValue({ currentData: vehicle });
  renderWithTransportYear(
    <ThemeProvider theme={theme}>
      <VehicleViewDetails vehicleId={vehicle.id} academicYearId="year-1" onClose={vi.fn()} />
    </ThemeProvider>
  );

  expect(screen.getByText('MH12AB1234')).toBeVisible();
  expect(screen.getByText('BUS-07')).toBeVisible();
  expect(screen.getByText('42')).toBeVisible();
  expect(screen.getByText('Inactive')).toBeVisible();
  expect(screen.getByText('Third-party vehicle')).toBeVisible();
  expect(screen.getByText('City Bus Service')).toBeVisible();
  expect(screen.getByText('Meera Shah')).toBeVisible();
  expect(screen.getByText('A.B. Transport & Co.')).toBeVisible();
  expect(screen.queryByText('Tata StarBus')).not.toBeInTheDocument();
  expect(screen.queryByText('Route-CC')).not.toBeInTheDocument();
});
