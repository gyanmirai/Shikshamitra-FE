import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { TransportStatus } from 'src/enums/trasnport-status';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, render, within, fireEvent } from '@testing-library/react';
import { useGetTransportApplicationsQuery } from 'src/redux/transport/vehicle-management/member-manage-api';

import TransportRequestTable from './TransportRequestTable';

let url = '';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(url),
}));
vi.mock('src/redux/transport/vehicle-management/member-manage-api', () => ({
  useGetTransportApplicationsQuery: vi.fn(),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    filters,
    onClearCriteria,
    exportLabel = 'Export',
    exportScope,
    columns,
    data,
  }: ICustomizableTableProps) => {
    const displayedColumns = columns.filter(({ id }) => id === 'grNo' || id === 'class');
    return (
      <>
        <button type="button" data-export-scope={exportScope}>
          {exportLabel}
        </button>
        {displayedColumns.map((column) => (
          <table key={column.id} aria-label={String(column.label)}>
            <thead>
              <tr>
                <th>
                  {column.label}
                  {column.headerAction}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={String(row.id)}>
                  <td data-export-value={column.exportValue?.(row[column.id], row)}>
                    {column.render?.(row[column.id], row)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        {filters?.map((filter) => (
          <span key={filter.column}>{filter.displayValue}</span>
        ))}
        <button type="button" onClick={onClearCriteria}>
          Clear filters
        </button>
      </>
    );
  },
}));

function renderRequests() {
  window.history.replaceState(null, '', `/transport/application-management${url ? `?${url}` : ''}`);
  return render(
    <TransportRequestTable
      academicYearId="year-1"
      onView={vi.fn()}
      onReview={vi.fn()}
      onCancel={vi.fn()}
      onChangeStop={vi.fn()}
    />
  );
}

describe('Transport request dashboard links', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetTransportApplicationsQuery).mockReturnValue({
      currentData: { data: [], totalCount: 0 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetTransportApplicationsQuery>);
  });

  it('selects Pending (zero enum value) directly from the URL and clears it from the URL', () => {
    url = 'status=Pending';
    renderRequests();
    expect(useGetTransportApplicationsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ status: TransportStatus.Pending, pageNumber: 1 }),
      { skip: false }
    );
    expect(screen.getByRole('tab', { name: 'Pending' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Export' })).toHaveAttribute(
      'data-export-scope',
      'loaded'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(window.location.search).toBe('');
  });

  it('ignores unknown status values in links', () => {
    url = 'status=unknown';
    renderRequests();
    expect(useGetTransportApplicationsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ status: undefined }),
      { skip: false }
    );
  });

  it('shows full-scope status counts and uses the existing URL filter when a tab is selected', () => {
    url = 'status=Pending';
    vi.mocked(useGetTransportApplicationsQuery).mockReturnValue({
      currentData: { data: [], totalCount: 12, statusCounts: { 0: 12, 1: 30, 3: 2 } },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetTransportApplicationsQuery>);
    renderRequests();
    const tabs = screen.getByRole('tablist', { name: 'Transport request status filter' });
    expect(within(tabs).getByRole('tab', { name: 'All 44' })).toBeVisible();
    expect(within(tabs).getByRole('tab', { name: 'Pending 12' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(tabs).getByRole('tab', { name: 'Rejected 0' })).toBeVisible();
    fireEvent.click(within(tabs).getByRole('tab', { name: 'Approved 30' }));
    expect(window.location.search).toBe('?status=Approve');
    expect(within(tabs).getByRole('tab', { name: 'Approved 30' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    fireEvent.click(within(tabs).getByRole('tab', { name: 'All 44' }));
    expect(window.location.search).toBe('');
    expect(within(tabs).getByRole('tab', { name: 'All 44' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('displays and exports the current GR number, legacy GR number, application fallback or staff code', async () => {
    url = '';
    vi.mocked(useGetTransportApplicationsQuery).mockReturnValue({
      currentData: {
        data: [
          {
            id: 'student-1',
            memberType: 0,
            grNumber: 'GR-100',
            grNo: '90',
            applicationNumber: 'APP-001',
          },
          {
            id: 'student-2',
            memberType: 0,
            grNumber: ' ',
            grNo: '101',
            applicationNumber: 'APP-002',
          },
          {
            id: 'student-3',
            memberType: 0,
            grNumber: null,
            grNo: '',
            applicationNumber: 'APP-003',
          },
          { id: 'staff-1', memberType: 1, grNo: 'EMP-001', applicationNumber: 'APP-004' },
          { id: 'student-4', memberType: 0, grNo: '' },
        ],
        totalCount: 5,
      },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetTransportApplicationsQuery>);
    renderRequests();
    expect(screen.getByRole('columnheader', { name: /^Member code/ })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Member code information' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'For students, shows GR No. when available or App No. otherwise. For staff, shows Employee Code.'
    );
    const values = ['GR-100', '101', 'APP-003', 'EMP-001', '—'];
    const cells = within(screen.getByRole('table', { name: 'Member code' })).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(values);
    expect(cells.map((cell) => cell.getAttribute('data-export-value'))).toEqual(values);
  });

  it('displays and exports only the member role when a student has class and division data', () => {
    url = '';
    vi.mocked(useGetTransportApplicationsQuery).mockReturnValue({
      currentData: {
        data: [
          { id: 'student-1', role: 'Student', class: 'Class 6', division: 'A' },
          { id: 'staff-1', role: 'Teacher' },
        ],
        totalCount: 2,
      },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetTransportApplicationsQuery>);
    renderRequests();
    const table = within(screen.getByRole('table', { name: 'Role' }));
    expect(table.getByRole('columnheader', { name: 'Role' })).toBeVisible();
    const cells = table.getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['Student', 'Teacher']);
    expect(cells.map((cell) => cell.getAttribute('data-export-value'))).toEqual([
      'Student',
      'Teacher',
    ]);
  });
});
