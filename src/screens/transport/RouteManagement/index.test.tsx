import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import RouteManagement from './index';

const navigation = vi.hoisted(() => ({
  query: '',
  push: vi.fn(),
  replace: vi.fn(),
}));
const permission = vi.hoisted(() => ({ names: [] as string[] }));
const getRouteById = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      globalState: { currentMedium: { id: 'medium-1' } },
      auth: { permissions: permission.names.map((name) => ({ name, isGranted: true })) },
    }),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: { action: React.ReactNode }) => <>{action}</>,
}));
vi.mock('src/redux/transport/pricing-model-api', () => ({ useGetPricingModelQuery: () => ({}) }));
vi.mock('src/redux/transport/vehicle-management/route-management-api', () => ({
  useGetRouteByIdQuery: getRouteById,
}));
vi.mock('./Components/RouteTable', () => ({ default: () => <div>Routes table</div> }));
vi.mock('./route-summary-drawer', () => ({ RouteSummaryDrawer: () => <div>Route summary</div> }));
vi.mock('./route-planning-workspace', () => ({
  RouteOperationsDrawer: ({ view }: { view: string }) => <div>Route operations: {view}</div>,
}));
vi.mock('./route-setup-screen', () => ({
  RouteSetupScreen: ({
    existingId,
    canEditPlanning,
    onPublished,
  }: {
    existingId: string;
    canEditPlanning: boolean;
    onPublished: (id: string) => void;
  }) => (
    <div>
      <div>
        {canEditPlanning ? 'Plan' : 'Edit legacy'} {existingId}
      </div>
      <button type="button" onClick={() => onPublished(existingId)}>
        Publish
      </button>
    </div>
  ),
}));

beforeEach(() => {
  navigation.query = '';
  navigation.replace.mockClear();
  permission.names = ['ShikshaMitra.Module.Transport.RouteManagement'];
  getRouteById.mockReset().mockReturnValue({});
});

it('keeps the table in place during setup and returns to its criteria after publication', () => {
  permission.names.push('Transport.RouteManagement.Add');
  navigation.query = 'status=Draft&page=2&size=25&setup=route-1';
  render(<RouteManagement />);

  expect(screen.getByText('Routes table')).toBeInTheDocument();
  expect(screen.getByText('Plan route-1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(navigation.replace).toHaveBeenCalledWith(
    '/transport/routeManagement?status=Draft&page=2&size=25',
    { scroll: false }
  );
});

it.each(['details', 'legacy'])(
  'sends old %s edit links to scoped setup for confirmed legacy routes',
  (edit) => {
    navigation.query = `search=school&routeId=route-1&view=stops&edit=${edit}`;
    getRouteById.mockReturnValue({ currentData: { publicationStatus: 'Legacy' } });
    render(<RouteManagement />);

    expect(getRouteById).toHaveBeenCalledWith(
      { routeId: 'route-1', academicMediumId: 'medium-1' },
      { skip: false }
    );
    expect(screen.getByText('Edit legacy route-1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create route' })).not.toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledWith(
      '/transport/routeManagement?search=school&setup=route-1',
      {
        scroll: false,
      }
    );
  }
);

it('keeps a published route outside setup when only legacy edit access applies', () => {
  navigation.query = 'routeId=route-1&view=stops&edit=details';
  getRouteById.mockReturnValue({ currentData: { publicationStatus: 'Published' } });
  render(<RouteManagement />);

  expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  expect(navigation.replace).toHaveBeenCalledWith('/transport/routeManagement', { scroll: false });
});

it('opens a scheduled trips deep link alongside the Routes table', () => {
  navigation.query = 'routeId=route-1&view=trips';
  render(<RouteManagement />);

  expect(screen.getByText('Routes table')).toBeInTheDocument();
  expect(screen.getByText('Route operations: trips')).toBeInTheDocument();
  expect(getRouteById).toHaveBeenCalledWith(
    { routeId: null, academicMediumId: 'medium-1' },
    {
      skip: true,
    }
  );
});
