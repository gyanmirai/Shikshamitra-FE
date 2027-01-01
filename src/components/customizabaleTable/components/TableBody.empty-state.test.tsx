import type { ReactNode } from 'react';

import { vi, it, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { TableBody } from './TableBody';

vi.mock('../../empty-content', () => ({
  EmptyContent: ({
    title,
    description,
    action,
  }: {
    title: ReactNode;
    description?: string;
    action?: ReactNode;
  }) => (
    <div data-testid="default-empty-content">
      {title}
      {description}
      {action}
    </div>
  ),
}));

describe('CustomizableTable empty state', () => {
  it('renders a supplied custom empty state for a genuinely empty table', () => {
    render(
      <table>
        <TableBody
          isLoading={false}
          data={[]}
          columns={[{ id: 'name', label: 'Name' }]}
          columnVisibility={{ name: true }}
          getStickyStyle={() => ({})}
          dense={false}
          onRowClick={vi.fn()}
          rowProps={() => ({})}
          expandedRows={{}}
          onExpandRow={vi.fn()}
          noDataText={<div data-testid="custom-empty-content">No exports yet</div>}
          tableRef={600}
        />
      </table>
    );

    expect(screen.getByTestId('custom-empty-content')).toBeVisible();
  });

  it('retains the default wrapper for a plain-text empty message', () => {
    const onAdd = vi.fn();
    render(
      <table>
        <TableBody
          isLoading={false}
          data={[]}
          columns={[{ id: 'name', label: 'Name' }]}
          columnVisibility={{ name: true }}
          getStickyStyle={() => ({})}
          dense={false}
          onRowClick={vi.fn()}
          rowProps={() => ({})}
          expandedRows={{}}
          onExpandRow={vi.fn()}
          noDataText="No data available"
          emptyAction={
            <button type="button" onClick={onAdd}>
              Add record
            </button>
          }
          tableRef={600}
        />
      </table>
    );

    expect(screen.getByTestId('default-empty-content')).toHaveTextContent('No data available');
    fireEvent.click(screen.getByRole('button', { name: 'Add record' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('replaces the true empty state with search-specific feedback and clears the criteria', () => {
    const onClearCriteria = vi.fn();

    render(
      <table>
        <TableBody
          isLoading={false}
          data={[]}
          columns={[{ id: 'name', label: 'Name' }]}
          columnVisibility={{ name: true }}
          getStickyStyle={() => ({})}
          dense={false}
          onRowClick={vi.fn()}
          rowProps={() => ({})}
          expandedRows={{}}
          onExpandRow={vi.fn()}
          noDataText="No exams yet"
          emptyAction={<button type="button">Create Exam</button>}
          tableRef={600}
          searchTerm="  aaaa  "
          onClearCriteria={onClearCriteria}
        />
      </table>
    );

    expect(screen.getByTestId('default-empty-content')).toHaveTextContent(
      'No results found for “aaaa”'
    );
    expect(screen.queryByText('Create Exam')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onClearCriteria).toHaveBeenCalledOnce();
  });

  it('uses filter-specific feedback when column filters return no rows', () => {
    render(
      <table>
        <TableBody
          isLoading={false}
          data={[]}
          columns={[{ id: 'name', label: 'Name' }]}
          columnVisibility={{ name: true }}
          getStickyStyle={() => ({})}
          dense={false}
          onRowClick={vi.fn()}
          rowProps={() => ({})}
          expandedRows={{}}
          onExpandRow={vi.fn()}
          noDataText="No employees exist"
          tableRef={600}
          hasActiveFilters
          onClearCriteria={vi.fn()}
        />
      </table>
    );

    expect(screen.getByTestId('default-empty-content')).toHaveTextContent('No results found');
    expect(screen.queryByText('No employees exist')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  });
  it('uses the compact empty state and preserves search reset behavior', () => {
    const clear = vi.fn();
    const props = {
      isLoading: false,
      data: [],
      columns: [{ id: 'name', label: 'Name' }],
      columnVisibility: { name: true },
      getStickyStyle: () => ({}),
      dense: true,
      onRowClick: vi.fn(),
      rowProps: () => ({}),
      expandedRows: {},
      onExpandRow: vi.fn(),
      noDataText: 'No students assigned to Nana Mava for this trip',
      emptyStatePresentation: {
        icon: <span data-testid="compact-icon" />,
        description: 'There are no students to mark at this stop.',
      },
      tableRef: 600,
      onClearCriteria: clear,
    };
    const { rerender } = render(
      <table>
        <TableBody {...props} />
      </table>
    );
    expect(screen.getByTestId('compact-icon')).toBeInTheDocument();
    expect(screen.getByText(props.noDataText)).toBeVisible();
    expect(screen.queryByTestId('default-empty-content')).not.toBeInTheDocument();
    rerender(
      <table>
        <TableBody {...props} searchTerm="Kavya" />
      </table>
    );
    expect(screen.getByText('No results found for “Kavya”')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(clear).toHaveBeenCalledOnce();
  });
});
