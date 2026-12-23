import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsActionsProps } from 'src/components/adaptive-three-dots-actions/types';

import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, render, within, fireEvent } from '@testing-library/react';
import { useGetDriverConductorDataQuery } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import DriverConductorTable from './DriverManagementTable';

vi.mock('src/redux/transport/vehicle-management/driver-conductor-api', () => ({
  useGetDriverConductorDataQuery: vi.fn(),
}));

vi.mock('src/components/label', () => ({
  Label: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    columns,
    data,
    getRowAction,
    onServerPagination,
    exportLabel = 'Export',
    exportScope,
  }: ICustomizableTableProps) => (
    <table data-export-scope={exportScope}>
      <caption>
        <button type="button">{exportLabel}</button>
      </caption>
      <tbody>
        {data.map((row, index) => {
          const action = getRowAction?.(row, index);
          return (
            <tr key={row.id} aria-label={action?.label} onClick={action?.onClick}>
              <td>{row.name}</td>
              <td>{row.employeeId}</td>
              <td>{row.assignedRoute}</td>
              <td>
                {columns
                  .find(({ id }) => id === 'documentStatus')
                  ?.render?.(row.documentStatus, row)}
              </td>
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
  default: ({ children, handleClose }: { children: React.ReactNode; handleClose: () => void }) => (
    <div role="dialog">
      {children}
      <button type="button" onClick={handleClose}>
        Close profile
      </button>
    </div>
  ),
}));
vi.mock('./DriverProfile', () => ({
  default: ({ staffId, academicYearId }: { staffId?: string; academicYearId: string }) => (
    <div>{staffId ? `Staff ${staffId} in ${academicYearId}` : 'Staff profile details'}</div>
  ),
}));

const record = {
  id: 'staff-1',
  employeeId: 'employee-guid-1',
  employeeCode: 'STF-001',
  name: 'Ravi Driver',
  roleId: 0,
  licenseExpiryDate: '2027-05-01T00:00:00.000Z',
  assignedRoute: 'North Route',
  status: 0,
  documentStatus: 'OnFile',
};

const props = () => ({
  academicYearId: 'year-1',
  onEdit: vi.fn(),
});

describe('Transport Staff table', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetDriverConductorDataQuery).mockReturnValue({
      currentData: { data: [record], totalCount: 50 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetDriverConductorDataQuery>);
  });

  it('opens the staff profile from the row and replaces the separate View icon', () => {
    const handlers = props();
    render(<DriverConductorTable {...handlers} />);
    expect(screen.getByText('STF-001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
    expect(screen.getByRole('table')).toHaveAttribute('data-export-scope', 'loaded');
    expect(screen.queryByRole('button', { name: 'View Ravi Driver' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Ravi Driver' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'staff-1' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('row', { name: 'View Ravi Driver' }));
    expect(screen.getByText('Staff profile details')).toBeInTheDocument();
  });

  it('requests the scoped HR directory staff on every server page', () => {
    render(<DriverConductorTable {...props()} />);
    expect(useGetDriverConductorDataQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        includeDirectoryStaff: true,
        pageNumber: 1,
        pageSize: 10,
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(useGetDriverConductorDataQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        includeDirectoryStaff: true,
        pageNumber: 2,
        pageSize: 25,
      })
    );
  });

  it('opens an exact linked staff profile independently of the current list page', () => {
    const onCloseLinkedProfile = vi.fn();
    render(
      <DriverConductorTable
        {...props()}
        linkedStaffId="staff-outside-page"
        onCloseLinkedProfile={onCloseLinkedProfile}
      />
    );
    expect(screen.getByText('Staff staff-outside-page in year-1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close profile' }));
    expect(onCloseLinkedProfile).toHaveBeenCalledTimes(1);
  });

  it('keeps Edit as the only row action and labels uploaded and missing documents', () => {
    const directoryRow = {
      ...record,
      id: 'employee-guid-2',
      employeeId: 'employee-guid-2',
      name: 'Meera Conductor',
      isDirectoryOnly: true,
      documentStatus: 'Pending',
    };
    vi.mocked(useGetDriverConductorDataQuery).mockReturnValue({
      currentData: { data: [record, directoryRow], totalCount: 2 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetDriverConductorDataQuery>);
    const handlers = props();
    render(<DriverConductorTable {...handlers} />);
    const saved = within(screen.getByRole('row', { name: 'View Ravi Driver' }));
    const fromDirectory = within(screen.getByRole('row', { name: 'View Meera Conductor' }));
    expect(saved.getByText('Uploaded')).toBeInTheDocument();
    expect(saved.getAllByRole('button')).toHaveLength(1);
    expect(fromDirectory.getByText('Pending')).toBeInTheDocument();
    expect(fromDirectory.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(fromDirectory.getByRole('button', { name: 'Edit Meera Conductor' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeGuid: directoryRow.employeeId,
        isDirectoryOnly: true,
        staffId: undefined,
      })
    );
  });
});
