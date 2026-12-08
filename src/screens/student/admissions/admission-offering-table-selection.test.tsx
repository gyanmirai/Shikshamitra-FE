import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { getExportableColumns } from 'src/components/customizabaleTable/utils';

import { AdmissionOfferingTable } from './admission-offering-table';
import { AdmissionOfferingRowActions } from './admission-offering-row-actions';

const tableProps = vi.hoisted(() => ({ current: {} as ICustomizableTableProps }));

vi.mock('src/components/customizabaleTable', () => ({
  default: (props: ICustomizableTableProps) => {
    tableProps.current = props;
    const { columns, data, handleRowClick, rowProps, noDataText } = props;
    return (
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id}>{column.renderColumn?.(column) ?? column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 && (
            <tr>
              <td colSpan={columns.length}>{noDataText}</td>
            </tr>
          )}
          {data.map((row, index) => (
            <tr
              key={row.id}
              {...rowProps?.(row, index)}
              onClick={() => handleRowClick?.(row, index)}
            >
              {columns.map((column) => (
                <td key={column.id}>{column.render?.(row[column.id], row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  },
}));
vi.mock('./admission-offering-columns', () => ({
  buildAdmissionOfferingColumns: () => [
    { id: 'name', label: 'Offering', render: (name: string) => name },
  ],
}));

const rows = [
  { id: 'ready', name: 'Class 1 General', isActive: false, canActivate: true },
  { id: 'active', name: 'Class 2 General', isActive: true, canActivate: false },
  { id: 'blocked', name: 'Class 3 General', isActive: false, canActivate: false },
] as AdmissionOfferingListItem[];

const props = () => ({
  rows,
  loading: false,
  totalCount: 3,
  page: 0,
  rowsPerPage: 10,
  search: '',
  canEdit: true,
  canActivate: true,
  canDeactivate: true,
  canDelete: true,
  onView: vi.fn(),
  onEdit: vi.fn(),
  onToggleActive: vi.fn(),
  onDelete: vi.fn(),
  onSearch: vi.fn(),
  onSort: vi.fn(),
  onPagination: vi.fn(),
  selection: {
    selectedIds: [],
    eligibleIds: ['ready'],
    disabled: false,
    onToggle: vi.fn(),
    onToggleAll: vi.fn(),
  },
});

describe('Offering table selection', () => {
  it('shows a single status with keyboard and hover help and omits the admission type subtitle', async () => {
    const { buildAdmissionOfferingColumns } = await vi.importActual<
      typeof import('./admission-offering-columns')
    >('./admission-offering-columns');
    const columns = buildAdmissionOfferingColumns(props());
    expect(
      columns
        .filter((column) => ['isActive', 'availabilityStatus'].includes(column.id))
        .map((column) => column.label)
    ).toEqual(['Status']);
    expect(columns.some((column) => column.label === 'School Level')).toBe(false);
    const offering = columns.find((column) => column.id === 'name')!;
    const status = columns.find((column) => column.id === 'availabilityStatus')!;
    const row = { ...rows[1], track: 2, availabilityStatus: 2 };
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        {offering.render?.(row.name, row)}
        {status.render?.(row.availabilityStatus, row)}
      </ThemeProvider>
    );

    expect(screen.getByText(row.name)).toBeVisible();
    expect(screen.queryByText('Management')).not.toBeInTheDocument();
    expect(status.exportValue?.(row.availabilityStatus, row)).toBe('Open');
    const badge = screen.getByText('Open');
    const user = userEvent.setup();
    await user.tab();
    expect(badge).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'This offering is accepting new applications.'
    );
    await user.tab();
    await user.hover(badge);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'This offering is accepting new applications.'
    );
  });

  it('keeps the overflow tooltip short and identifies the offering to screen readers', async () => {
    const row = { ...rows[1], code: 'ADM-CLASS-2', canDelete: false };
    const actions = props();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionOfferingRowActions row={row} {...actions} />
      </ThemeProvider>
    );
    const moreActions = screen.getByRole('button', { name: 'More actions for ADM-CLASS-2' });
    fireEvent.mouseOver(moreActions);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/^More actions$/);
    fireEvent.click(moreActions);
    expect(screen.getByRole('menu', { name: 'More actions for ADM-CLASS-2' })).toBeVisible();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Deactivate' }));
    expect(actions.onToggleActive).toHaveBeenCalledWith(row);
    fireEvent.click(await screen.findByRole('button', { name: `Delete ${row.name || row.code}` }));
    expect(actions.onDelete).toHaveBeenCalledWith(row);
  });

  it('limits pagination to the four supported page sizes', () => {
    render(<AdmissionOfferingTable {...props()} />);
    expect(tableProps.current.rowsPerPageOptions).toEqual([10, 25, 50, 100]);
  });

  it('places Applications next to the pinned Offering in the table and export', async () => {
    const { buildAdmissionOfferingColumns } = await vi.importActual<
      typeof import('./admission-offering-columns')
    >('./admission-offering-columns');
    const columns = buildAdmissionOfferingColumns(props());
    expect(columns.slice(0, 2)).toMatchObject([
      { id: 'name', sticky: true },
      { id: 'applicationCount', label: 'Applications', filterType: 'number', isFilter: true },
    ]);

    expect(columns.find(({ id }) => id === 'actions')).toMatchObject({
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
    });

    const visibleColumns = Object.fromEntries(columns.map(({ id }) => [id, true]));
    expect(
      getExportableColumns(columns, visibleColumns)
        .slice(0, 2)
        .map(({ label }) => label)
    ).toEqual(['Offering', 'Applications']);
  });

  it('aligns the opening date, applications and actions with their left-aligned headings', async () => {
    const { buildAdmissionOfferingColumns } = await vi.importActual<
      typeof import('./admission-offering-columns')
    >('./admission-offering-columns');
    const columns = buildAdmissionOfferingColumns(props());
    const leftAligned = ['effectiveOpenDate', 'applicationCount', 'actions'];
    expect(
      columns.filter((column) => leftAligned.includes(column.id)).map((column) => column.align)
    ).toEqual(['left', 'left', 'left']);
  });

  it('selects a ready offering without opening its details', () => {
    const input = props();
    render(<AdmissionOfferingTable {...input} />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Class 1 General For Activation' })
    );
    expect(input.selection.onToggle).toHaveBeenCalledWith(rows[0], true);
    expect(input.onView).not.toHaveBeenCalled();
  });
  it('disables active and blocked offerings', () => {
    render(<AdmissionOfferingTable {...props()} />);
    expect(
      screen.getByRole('checkbox', { name: 'Select Class 2 General For Activation' })
    ).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: 'Select Class 3 General For Activation' })
    ).toBeDisabled();
  });
  it('offers select-all only for eligible rows on the current page', () => {
    const input = props();
    render(<AdmissionOfferingTable {...input} />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select All Eligible Offerings on This Page' })
    );
    expect(input.selection.onToggleAll).toHaveBeenCalledWith(true);
  });
  it('supports checkbox keyboard input without triggering the row shortcut', () => {
    const input = props();
    render(<AdmissionOfferingTable {...input} />);
    fireEvent.keyDown(
      screen.getByRole('checkbox', { name: 'Select Class 1 General For Activation' }),
      { key: ' ' }
    );
    expect(input.onView).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByText('Class 1 General').closest('tr')!, { key: 'Enter' });
    expect(input.onView).toHaveBeenCalledWith(rows[0]);
  });
  it('locks all selection controls during loading or activation', () => {
    const input = props();
    input.selection.disabled = true;
    render(<AdmissionOfferingTable {...input} />);
    screen.getAllByRole('checkbox').forEach((checkbox) => expect(checkbox).toBeDisabled());
  });
  it('does not show selection without activation permission', () => {
    render(<AdmissionOfferingTable {...props()} canActivate={false} selection={undefined} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
  it('disables select-all on an empty page', () => {
    const input = props();
    render(
      <AdmissionOfferingTable
        {...input}
        rows={[]}
        selection={{ ...input.selection, eligibleIds: [] }}
      />
    );
    expect(
      screen.getByRole('checkbox', { name: 'Select All Eligible Offerings on This Page' })
    ).toBeDisabled();
  });

  it('offers filter recovery inside the empty table instead of claiming no offerings exist', () => {
    const onClearFilters = vi.fn();
    render(
      <AdmissionOfferingTable
        {...props()}
        rows={[]}
        filteredEmpty
        onClearFilters={onClearFilters}
      />
    );
    expect(screen.getByText('No Admission Offerings Match the Selected Filters.')).toBeVisible();
    expect(
      screen.queryByText('No Admission Offering Has Been Configured.')
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(onClearFilters).toHaveBeenCalledOnce();
  });

  it('keeps a distinct initial empty state without a filter reset action', () => {
    render(<AdmissionOfferingTable {...props()} rows={[]} />);
    expect(screen.getByText('No Admission Offering Has Been Configured.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Clear Filters' })).not.toBeInTheDocument();
  });
  it('wires shared server filters and refresh state while keeping current rows visible', () => {
    const onFilters = vi.fn();
    const filters = [{ column: 'applicationCount', type: 'equals', value: 0, valueType: 'number' }];
    render(
      <AdmissionOfferingTable {...props()} filters={filters} onFilters={onFilters} refreshing />
    );
    expect(tableProps.current.isRefreshing).toBe(true);
    expect(tableProps.current.isLoading).toBe(false);
    expect(tableProps.current.serverSideFilter).toBe(true);
    expect(tableProps.current.filters).toEqual(filters);
    tableProps.current.onServerFilter?.(filters);
    expect(onFilters).toHaveBeenCalledWith(filters);
    expect(screen.getByText('Class 1 General')).toBeVisible();
  });
  it('shows the missing academic prerequisite instead of a successful empty list', () => {
    render(
      <AdmissionOfferingTable
        {...props()}
        rows={[]}
        prerequisite="Select a board and medium to view admission offerings."
      />
    );
    expect(
      screen.getByText('Select a board and medium to view admission offerings.')
    ).toBeVisible();
    expect(
      screen.queryByText('No Admission Offering Has Been Configured.')
    ).not.toBeInTheDocument();
  });
});
