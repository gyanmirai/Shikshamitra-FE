import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { it, vi, expect } from 'vitest';
import { renderWithTransportYear } from 'src/screens/transport/test-utils';
import { screen, fireEvent } from '@testing-library/react';

import RouteTable from './RouteTable';

const { push, replace, listQuery, getRouteList, refetch } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  listQuery: { value: '' },
  getRouteList: vi.fn<
    () => {
      currentData?: {
        data: Array<{ id: string; routeName?: string; publicationStatus?: string }>;
        totalCount: number;
      };
      isFetching?: boolean;
      error?: unknown;
      refetch?: () => void;
    }
  >(() => ({ currentData: { data: [], totalCount: 0 } })),
  refetch: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(listQuery.value),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useGetRoutesQuery: getRouteList,
}));
vi.mock('./ChangeStopStatusForm', () => ({ default: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    onServerFilter,
    columns,
    data,
    getRowAction,
    isLoading,
    isRefreshing,
    errorContent,
    emptyAction,
    noDataText,
    exportLabel = 'Export',
    exportScope,
  }: ICustomizableTableProps) => (
    <div
      data-testid="routes-state"
      data-loading={String(Boolean(isLoading))}
      data-refreshing={String(Boolean(isRefreshing))}
      data-count={data.length}
      data-export-scope={exportScope}
    >
      <button type="button">{exportLabel}</button>
      {!data.length && !isLoading && !errorContent && (
        <div>
          {noDataText}
          {emptyAction}
        </div>
      )}
      <button
        type="button"
        onClick={() =>
          onServerFilter?.([
            { column: 'publicationStatus', type: 'equals', valueType: 'enum', value: 'Inactive' },
          ])
        }
      >
        Filter inactive routes
      </button>
      {data
        .filter((row) => row.routeName)
        .map((row, index) => {
          const action = getRowAction?.(row, index);
          return (
            <div key={row.id}>
              <button type="button" onClick={action?.onClick}>
                {action?.label}
              </button>
              {columns.find(({ id }) => id === 'actions')?.render?.(undefined, row)}
            </div>
          );
        })}
      {errorContent}
    </div>
  ),
}));

it('uses the standard Export label and leaves the empty routes message without a second create action', () => {
  listQuery.value = '';
  getRouteList.mockReturnValue({ currentData: { data: [], totalCount: 0 } });
  renderWithTransportYear(<RouteTable academicYearId="year-1" canEdit canEditLegacy />);

  expect(screen.getByText('No routes have been created.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Create route' })).not.toBeInTheDocument();
  expect(screen.getByTestId('routes-state')).toHaveAttribute('data-export-scope', 'loaded');
});

it('maps Active to legacy active records and resets the page on a new status filter', () => {
  listQuery.value = 'search=school&page=2&status=Active';
  renderWithTransportYear(<RouteTable academicYearId="year-1" canEdit canEditLegacy />);

  expect(getRouteList).toHaveBeenCalledWith(
    expect.objectContaining({
      academicYearId: 'year-1',
      search: 'school',
      publicationStatus: 'Legacy',
      status: 0,
    })
  );

  fireEvent.click(screen.getByRole('button', { name: 'Filter inactive routes' }));
  expect(replace).toHaveBeenCalledWith('/transport/routeManagement?search=school&status=Inactive', {
    scroll: false,
  });
});

it('keeps the loading, refresh, and retry states distinct', () => {
  listQuery.value = '';
  getRouteList.mockReturnValue({ isFetching: true });
  const screenView = renderWithTransportYear(
    <RouteTable academicYearId="year-1" canEdit canEditLegacy />
  );
  const state = screen.getByTestId('routes-state');
  expect(state).toHaveAttribute('data-loading', 'true');
  expect(state).toHaveAttribute('data-refreshing', 'false');

  getRouteList.mockReturnValue({
    currentData: { data: [{ id: 'route-1' }], totalCount: 1 },
    isFetching: true,
  });
  screenView.rerender(<RouteTable academicYearId="year-1" canEdit canEditLegacy />);
  expect(state).toHaveAttribute('data-loading', 'false');
  expect(state).toHaveAttribute('data-refreshing', 'true');
  expect(state).toHaveAttribute('data-count', '1');

  getRouteList.mockReturnValue({ error: { status: 500 }, refetch });
  screenView.rerender(<RouteTable academicYearId="year-1" canEdit canEditLegacy />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading routes' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('opens the summary from the row and sends each permitted edit to the setup drawer', () => {
  listQuery.value = 'search=school&page=2&size=25';
  getRouteList.mockReturnValue({
    currentData: {
      data: [
        { id: 'published-1', routeName: 'North', publicationStatus: 'Published' },
        { id: 'draft-1', routeName: 'South', publicationStatus: 'Draft' },
        { id: 'legacy-1', routeName: 'West', publicationStatus: 'Legacy' },
      ],
      totalCount: 3,
    },
  });
  const routeTable = renderWithTransportYear(
    <RouteTable academicYearId="year-1" canEdit canEditLegacy />
  );

  fireEvent.click(screen.getByRole('button', { name: 'View North' }));
  expect(push).toHaveBeenCalledWith(
    '/transport/routeManagement?search=school&page=2&size=25&routeId=published-1&view=summary',
    { scroll: false }
  );
  expect(screen.queryByRole('link', { name: 'View North' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Edit North' })).toHaveAttribute(
    'href',
    '/transport/routeManagement?search=school&page=2&size=25&setup=published-1'
  );
  expect(screen.getByRole('link', { name: 'Resume setup for South' })).toHaveAttribute(
    'href',
    '/transport/routeManagement?search=school&page=2&size=25&setup=draft-1'
  );

  routeTable.rerender(<RouteTable academicYearId="year-1" canEdit={false} canEditLegacy />);
  expect(screen.queryByRole('link', { name: 'Edit North' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Edit West' })).toHaveAttribute(
    'href',
    '/transport/routeManagement?search=school&page=2&size=25&setup=legacy-1'
  );
  expect(screen.getByRole('button', { name: 'Change status for West' })).toBeInTheDocument();
});
