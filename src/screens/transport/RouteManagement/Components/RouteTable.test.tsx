import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { it, vi, expect } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';

import RouteTable from './RouteTable';

const { replace, listQuery, getRouteList, refetch } = vi.hoisted(() => ({
  replace: vi.fn(),
  listQuery: { value: '' },
  getRouteList: vi.fn<
    () => {
      currentData?: { data: Array<{ id: string }>; totalCount: number };
      isFetching?: boolean;
      error?: unknown;
      refetch?: () => void;
    }
  >(() => ({ currentData: { data: [], totalCount: 0 } })),
  refetch: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(listQuery.value),
}));
vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useGetRoutesQuery: getRouteList,
}));
vi.mock('./ChangeStopStatusForm', () => ({ default: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    onServerFilter,
    data,
    isLoading,
    isRefreshing,
    errorContent,
  }: ICustomizableTableProps) => (
    <div
      data-testid="routes-state"
      data-loading={String(Boolean(isLoading))}
      data-refreshing={String(Boolean(isRefreshing))}
      data-count={data.length}
    >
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
      {errorContent}
    </div>
  ),
}));

it('maps Active to legacy active records and resets the page on a new status filter', () => {
  listQuery.value = 'search=school&page=2&status=Active';
  renderWithProviders(<RouteTable academicMediumId="medium-1" canEdit onCreate={vi.fn()} />);

  expect(getRouteList).toHaveBeenCalledWith(
    expect.objectContaining({
      academicMediumId: 'medium-1',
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
  const screenView = renderWithProviders(
    <RouteTable academicMediumId="medium-1" canEdit onCreate={vi.fn()} />
  );
  const state = screen.getByTestId('routes-state');
  expect(state).toHaveAttribute('data-loading', 'true');
  expect(state).toHaveAttribute('data-refreshing', 'false');

  getRouteList.mockReturnValue({
    currentData: { data: [{ id: 'route-1' }], totalCount: 1 },
    isFetching: true,
  });
  screenView.rerender(<RouteTable academicMediumId="medium-1" canEdit onCreate={vi.fn()} />);
  expect(state).toHaveAttribute('data-loading', 'false');
  expect(state).toHaveAttribute('data-refreshing', 'true');
  expect(state).toHaveAttribute('data-count', '1');

  getRouteList.mockReturnValue({ error: { status: 500 }, refetch });
  screenView.rerender(<RouteTable academicMediumId="medium-1" canEdit onCreate={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading routes' }));
  expect(refetch).toHaveBeenCalledOnce();
});
