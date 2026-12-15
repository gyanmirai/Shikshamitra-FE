import type { ReactNode, FormEventHandler } from 'react';

import { it, vi, expect } from 'vitest';
import { screen, render, within, waitFor, fireEvent } from '@testing-library/react';

import AssignRouteForm from './AssignRouteForm';

const calls = vi.hoisted(() => ({ assign: vi.fn(), warn: vi.fn(), success: vi.fn() }));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { warning: calls.warn, success: calls.success, error: vi.fn() },
}));
vi.mock('src/components/customDialog', () => ({
  default: ({
    children,
    formProps,
  }: {
    children: ReactNode;
    formProps: { onSubmit: FormEventHandler };
  }) => (
    <div role="dialog">
      <form onSubmit={formProps.onSubmit}>{children}</form>
    </div>
  ),
  DialogScrollContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    options,
    value,
    onChange,
  }: {
    label: string;
    options: { label: string; value: string }[];
    value: string;
    onChange: (value: string) => void;
  }) => (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {!options.some((item) => item.value === '') && <option value="" />}
      {options.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useAssignVehicleToRouteMutation: () => [calls.assign, { isLoading: false }],
}));
vi.mock('src/redux/transport/vehicle-management/vehicle-management-api', () => ({
  useGetVehicleOptionsQuery: () => ({ currentData: [{ value: 'vehicle-1', label: 'School Bus' }] }),
}));
vi.mock('src/redux/transport/vehicle-management/driver-conductor-api', () => ({
  useGetAvailableRoutesQuery: () => ({
    currentData: [{ value: 'route-1', label: 'School Route' }],
  }),
  useGetStaffOptionsQuery: () => ({ currentData: [] }),
  useGetTransportStaffEmployeeDocumentsQuery: (_scope: unknown, options: { skip: boolean }) => ({
    currentData: options.skip
      ? undefined
      : {
          licenceStatus: 'Expired',
          documents: [{ name: 'Driving licence copy', status: 'Missing', isRequired: true }],
        },
  }),
}));

it('warns in a toast and still saves an assignment when a required document is missing', async () => {
  calls.assign.mockReturnValue({ unwrap: () => Promise.resolve() });
  const close = vi.fn();
  render(
    <AssignRouteForm
      academicMediumId="medium-1"
      driverData={{
        id: 'staff-1',
        employeeId: 'STF-101',
        name: 'Ravi',
        role: 'Driver',
        licenceExpiry: '',
        avatarUrl: '',
        phoneNo: '',
        experience: '',
        status: 'Active',
      }}
      onClose={close}
    />
  );

  expect(calls.warn).toHaveBeenCalledWith({
    message: expect.stringContaining('Driving licence copy'),
  });
  expect(calls.warn).toHaveBeenCalledWith({
    message: expect.stringContaining('licence has expired'),
  });
  expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Route' }), {
    target: { value: 'route-1' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Vehicle' }), {
    target: { value: 'vehicle-1' },
  });
  const submit = screen.getByRole('button', { name: 'Assign route' });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  await waitFor(() =>
    expect(calls.assign).toHaveBeenCalledWith({
      routeId: 'route-1',
      academicMediumId: 'medium-1',
      body: { vehicleId: 'vehicle-1', driverStaffId: 'staff-1', conductorStaffId: null },
    })
  );
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(calls.warn).toHaveBeenCalledOnce();
});
