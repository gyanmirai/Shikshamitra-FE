import type { ReactNode } from 'react';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';

import StopManagement from '../index';
import StopManagementTable from './StopManagementTable';

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: vi.fn(),
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    data,
    isLoading,
    onServerFilter,
    filters,
    exportLabel = 'Export',
    exportScope,
  }: ICustomizableTableProps) => (
    <div data-testid="stop-table" data-loading={String(isLoading)} data-export-scope={exportScope}>
      <button type="button">{exportLabel}</button>
      {(data ?? []).map((row) => (
        <div key={row.id} data-testid="stop-row">
          {row.stopName}
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onServerFilter?.([
            { column: 'status', type: 'equals', valueType: 'enum', value: '0' },
            { column: 'zone', type: 'equals', valueType: 'string', value: ' Old City ' },
          ])
        }
      >
        Apply filters
      </button>
      <button
        type="button"
        onClick={() => onServerFilter?.(filters?.filter(({ column }) => column !== 'zone') ?? [])}
      >
        Remove zone filter
      </button>
    </div>
  ),
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: { action?: ReactNode }) => <div>{action}</div>,
}));
vi.mock('../AddStopComponents/stop-editor-drawer', () => ({ StopEditorDrawer: () => null }));

vi.mock('src/components/three-dots-actions', () => ({
  default: () => <button type="button">actions</button>,
}));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-testid={`icon-${icon}`} />,
}));

vi.mock('./ChangeStopStatusForm', () => ({
  default: () => null,
}));

const mockedUseQueryAndMutation = useQueryAndMutation as ReturnType<typeof vi.fn>;

describe('StopManagementTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseQueryAndMutation.mockReturnValue({
      currentData: {
        data: [
          {
            id: 'stop-1',
            stopName: 'Central Stop',
            status: 0,
          },
        ],
      },
      isLoading: false,
    });
  });

  it('renders fetched stop rows instead of an empty table', () => {
    renderWithTransportYear(<StopManagementTable onEdit={vi.fn()} />);

    expect(screen.getByTestId('stop-table')).toHaveAttribute('data-loading', 'false');
    expect(screen.getByTestId('stop-table')).toHaveAttribute('data-export-scope', 'loaded');
    expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
    expect(screen.getByText('Central Stop')).toBeInTheDocument();
    expect(screen.getAllByTestId('stop-row')).toHaveLength(1);
  });

  it('queries stops with the current academic year and default table page size', () => {
    renderWithTransportYear(<StopManagementTable onEdit={vi.fn()} />);

    expect(mockedUseQueryAndMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'query',
        params: {
          academicYearId: 'year-1',
          pageNumber: 1,
          pageSize: 10,
        },
        options: { skip: false },
      })
    );
  });

  it('sends supported column filters to the server and clears one at a time', () => {
    renderWithTransportYear(<StopManagementTable onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(mockedUseQueryAndMutation).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: {
          academicYearId: 'year-1',
          pageNumber: 1,
          pageSize: 10,
          status: 0,
          zoneId: 'Old City',
        },
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove zone filter' }));
    expect(mockedUseQueryAndMutation).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: { academicYearId: 'year-1', pageNumber: 1, pageSize: 10, status: 0 },
      })
    );
  });

  it('prompts for an academic year before offering Add stop or querying records', () => {
    renderWithTransportYear(<StopManagement />, {
      preloadedState: { globalState: { currentYear: null } },
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Select an academic year to manage stops.'
    );
    expect(screen.queryByRole('button', { name: 'Add stop' })).not.toBeInTheDocument();
    expect(mockedUseQueryAndMutation).not.toHaveBeenCalled();
  });
});
