import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsActionsProps } from 'src/components/adaptive-three-dots-actions/types';

import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, render, within, waitFor, fireEvent } from '@testing-library/react';
import { useGetDriverConductorDataQuery } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import DriverConductorTable from './DriverManagementTable';

const { changeStatus, unwrapStatus } = vi.hoisted(() => ({
  changeStatus: vi.fn(),
  unwrapStatus: vi.fn(),
}));

vi.mock('src/redux/transport/vehicle-management/driver-conductor-api', () => ({
  useGetDriverConductorDataQuery: vi.fn(),
  useChangeDriverConductorStatusMutation: () => [changeStatus, { isLoading: false }],
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, getRowAction, onServerPagination }: ICustomizableTableProps) => (
    <table>
      <tbody>
        {data.map((row, index) => {
          const action = getRowAction?.(row, index);
          return (
            <tr key={row.id} aria-label={action?.label} onClick={action?.onClick}>
              <td>{row.name}</td>
              <td>{row.employeeId}</td>
              <td>{row.assignedRoute}</td>
              <td>{columns.find(({ id }) => id === 'actions')?.render?.(null, row)}</td>
            </tr>
          );
        })}
        <tr>
          <td>
            <button type="button" onClick={() => onServerPagination?.(2, 25)}>
              Next page
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  ),
}));

vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: AdaptiveThreeDotsActionsProps) => (
    <>
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            action.onClick?.();
          }}
        >
          {action.ariaLabel ?? action.label}
        </button>
      ))}
    </>
  ),
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div role="dialog">{children}</div>,
}));
vi.mock('./AssignRouteForm', () => ({ default: () => null }));
vi.mock('./DriverProfile', () => ({ default: () => <div>Staff profile details</div> }));

const record = {
  id: 'staff-1',
  employeeId: 'employee-guid-1',
  employeeCode: 'STF-001',
  name: 'Ravi Driver',
  roleId: 0,
  licenseExpiryDate: '2027-05-01T00:00:00.000Z',
  assignedRoute: 'North Route',
  status: 0,
};

const props = () => ({
  academicMediumId: 'medium-1',
  canAssignRoute: true,
  onEdit: vi.fn(),
  onAdd: vi.fn(),
});

describe('Transport Staff table', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    unwrapStatus.mockResolvedValue(undefined);
    changeStatus.mockReturnValue({ unwrap: unwrapStatus });
    vi.mocked(useGetDriverConductorDataQuery).mockReturnValue({
      currentData: { data: [record], totalCount: 50 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetDriverConductorDataQuery>);
  });

  it('opens the staff profile from the row and replaces the separate View icon', () => {
    const handlers = props();
    render(<DriverConductorTable {...handlers} />);
    expect(screen.getByText('STF-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Ravi Driver' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Ravi Driver' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'staff-1' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('row', { name: 'View Ravi Driver' }));
    expect(screen.getByText('Staff profile details')).toBeInTheDocument();
  });

  it('queries the staff API for the selected page and hides assignment when the user lacks access', () => {
    render(<DriverConductorTable {...props()} canAssignRoute={false} />);
    expect(useGetDriverConductorDataQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ academicMediumId: 'medium-1', pageNumber: 1, pageSize: 10 })
    );
    expect(
      screen.queryByRole('button', { name: 'Assign route to Ravi Driver' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(useGetDriverConductorDataQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ academicMediumId: 'medium-1', pageNumber: 2, pageSize: 25 })
    );
  });

  it.each([
    {
      current: 0,
      next: 2,
      action: 'Mark inactive',
      title: 'Mark Staff Inactive?',
      remarks: 'Marked inactive',
    },
    {
      current: 2,
      next: 0,
      action: 'Mark active',
      title: 'Mark Staff Active?',
      remarks: 'Marked active',
    },
  ])('requires confirmation before updating staff status to $next', async ({
    current,
    next,
    action,
    title,
    remarks,
  }) => {
    vi.mocked(useGetDriverConductorDataQuery).mockReturnValue({
      currentData: { data: [{ ...record, status: current }], totalCount: 1 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetDriverConductorDataQuery>);
    render(<DriverConductorTable {...props()} />);

    const statusButton = () => screen.getByRole('button', { name: `${action} for Ravi Driver` });
    fireEvent.click(statusButton());
    const dialog = () => screen.getByRole('dialog', { name: title });
    expect(dialog()).toHaveAccessibleDescription(/Ravi Driver/);
    expect(changeStatus).not.toHaveBeenCalled();

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    expect(changeStatus).not.toHaveBeenCalled();
    fireEvent.click(statusButton());
    fireEvent.click(within(dialog()).getByRole('button', { name: action }));

    expect(changeStatus).toHaveBeenCalledExactlyOnceWith({
      staffId: 'staff-1',
      academicMediumId: 'medium-1',
      body: { status: next, remarks },
    });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).not.toBeInTheDocument());
  });
});
