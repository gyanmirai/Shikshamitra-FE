import { vi, it, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { screen, waitFor } from '@testing-library/react';
import { TransportStatus } from 'src/enums/trasnport-status';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import RouteTransferDrawer from './route-transfer-drawer';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  approve: vi.fn(),
  service: 'Both',
}));

vi.mock('src/redux/student/records/student-record-photo-api', () => ({
  useGetStudentRecordPhotoQuery: () => ({
    currentData: undefined,
    isError: false,
    isFetching: false,
  }),
}));

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('src/redux/transport/route-transfer-api', () => ({
  useGetRouteTransferContextQuery: () => ({
    currentData: {
      sourceAssignmentId: 'source-assignment',
      service: mocks.service,
      schoolDate: '2026-12-22',
      currentRouteName: 'Current bus route',
      currentPickupStopName: 'Old stop',
      currentDropStopName: 'Old stop',
      currentSeats: [],
      currentFare: 1000,
      currentFeePeriod: 'Monthly',
      routes: [
        {
          routeId: 'new-route',
          routeName: 'New bus route',
          pickupStops: [{ stopId: 'new-stop', stopName: 'New stop' }],
          dropStops: [{ stopId: 'new-stop', stopName: 'New stop' }],
        },
      ],
    },
    refetch: vi.fn(),
  }),
}));

vi.mock('src/redux/transport/vehicle-management/member-manage-api', async (original) => ({
  ...(await original<typeof import('src/redux/transport/vehicle-management/member-manage-api')>()),
  useAddTransportMemberMutation: () => [mocks.create],
  useUpdateTransportApplicationMutation: () => [mocks.update],
}));

vi.mock('src/redux/transport/vehicle-management/routeStopApi', async (original) => ({
  ...(await original<typeof import('src/redux/transport/vehicle-management/routeStopApi')>()),
  useGetTransportRequestRouteOptionsQuery: () => ({
    currentData: [
      {
        routeId: 'new-route',
        canAssign: true,
        remainingSeats: 5,
        pickupRemainingSeats: 5,
        dropRemainingSeats: 5,
        estimatedFeeAmount: 1200,
        feePeriod: 'Monthly',
      },
    ],
  }),
  useStatusRouteStopDataMutation: () => [mocks.approve],
}));

const request = {
  id: 'old-request',
  memberId: 'member',
  studentId: 'student',
  sourceId: 'student',
  name: 'Aarav Patel',
  memberType: 0,
  status: TransportStatus.Approve,
} as Parameters<typeof RouteTransferDrawer>[0]['request'];

function renderDrawer() {
  const onClose = vi.fn();
  renderWithTransportYear(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <RouteTransferDrawer academicYearId="year-1" request={request} onClose={onClose} />
      </ThemeProvider>
    </LocalizationProvider>
  );
  return onClose;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.service = 'Both';
  mocks.create.mockReturnValue({ unwrap: async () => ({ id: 'transfer' }) });
  mocks.approve.mockReturnValue({ unwrap: async () => ({ id: 'transfer' }) });
});

it.each(['Pickup', 'Drop'])(
  'retains the existing %s-only service when transferring',
  async (service) => {
    mocks.service = service;
    const user = userEvent.setup();
    renderDrawer();
    await user.click(screen.getByRole('combobox', { name: 'Route' }));
    await user.click(screen.getByRole('option', { name: 'New bus route' }));
    await user.click(
      screen.getByRole('combobox', { name: service === 'Pickup' ? 'Pickup stop' : 'Drop stop' })
    );
    await user.click(screen.getByRole('option', { name: 'New stop' }));
    expect(
      screen.queryByRole('combobox', { name: service === 'Pickup' ? 'Drop stop' : 'Pickup stop' })
    ).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Family moved');
    await user.click(screen.getByRole('button', { name: 'Save as pending' }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            pickupType: service.toLowerCase(),
            requestedPickupStopId: service === 'Pickup' ? 'new-stop' : null,
            requestedDropStopId: service === 'Drop' ? 'new-stop' : null,
          }),
        })
      )
    );
  }
);

it('shows the current assignment and supports saving a transfer without changing it', async () => {
  const user = userEvent.setup();
  const onClose = renderDrawer();
  expect(screen.getByText('Current bus route')).toBeVisible();
  expect(screen.getByText('Old stop')).toBeVisible();
  await user.click(screen.getByRole('combobox', { name: 'Route' }));
  await user.click(screen.getByRole('option', { name: 'New bus route' }));
  await user.click(screen.getByRole('combobox', { name: 'Pickup stop' }));
  await user.click(screen.getByRole('option', { name: 'New stop' }));
  await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Family moved');
  await user.click(screen.getByRole('button', { name: 'Save as pending' }));
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          applicationType: 2,
          transferSourceAssignmentId: 'source-assignment',
          preferredRouteId: 'new-route',
          requestedPickupStopId: 'new-stop',
          requestedDropStopId: 'new-stop',
          description: 'Family moved',
        }),
      })
    )
  );
  expect(mocks.approve).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});

it('requires recorded parent confirmation before approving a transfer and supports assigning seats later', async () => {
  const user = userEvent.setup();
  const onClose = renderDrawer();
  await user.click(screen.getByRole('combobox', { name: 'Route' }));
  await user.click(screen.getByRole('option', { name: 'New bus route' }));
  await user.click(screen.getByRole('combobox', { name: 'Pickup stop' }));
  await user.click(screen.getByRole('option', { name: 'New stop' }));
  await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Family moved');
  await user.click(screen.getByRole('button', { name: 'Approve transfer' }));
  expect(mocks.create).not.toHaveBeenCalled();
  await user.click(screen.getByRole('checkbox', { name: /parent confirmed/i }));
  await user.click(screen.getByRole('combobox', { name: 'Confirmation method' }));
  await user.click(screen.getByRole('option', { name: 'Phone' }));
  await user.click(screen.getByRole('button', { name: 'Approve transfer' }));
  await waitFor(() =>
    expect(mocks.approve).toHaveBeenCalledWith(
      expect.objectContaining({
        applicationId: 'transfer',
        body: expect.objectContaining({
          status: TransportStatus.Approve,
          routeId: 'new-route',
          pickupStopId: 'new-stop',
          dropStopId: 'new-stop',
          effectiveDate: '2026-12-22',
        }),
      })
    )
  );
  expect(mocks.create).toHaveBeenCalledWith(
    expect.objectContaining({
      body: expect.objectContaining({
        parentConfirmationMethod: 'Phone',
        transferConfirmedFareAmount: 1200,
        transferConfirmedFeePeriod: 'Monthly',
      }),
    })
  );
  expect(onClose).toHaveBeenCalled();
});
