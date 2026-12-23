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
      globalState: { currentYear: { id: 'year-1' } },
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
vi.mock('./route-summary-drawer', () => ({
  RouteSummaryDrawer: ({ onEdit }: { onEdit: () => void }) => (
    <div>
      Route summary
      <button type="button" onClick={onEdit}>
        Edit route
      </button>
    </div>
  ),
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
  navigation.push.mockClear();
  navigation.replace.mockClear();
  permission.names = ['ShikshaMitra.Module.Transport.RouteManagement'];
  getRouteById.mockReset().mockReturnValue({});
});

it('opens route setup from the header Create route button', () => {
  permission.names.push('Transport.RouteManagement.Add');
  render(<RouteManagement />);
  fireEvent.click(screen.getByRole('button', { name: 'Create route' }));
  expect(navigation.push).toHaveBeenCalledWith('/transport/routeManagement?setup=new', {
    scroll: false,
  });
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
      { routeId: 'route-1', academicYearId: 'year-1' },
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

it.each(['&view=stops', '&view=trips', '&view=migration', ''])(
  'returns obsolete route links (%s) to the filtered Routes list',
  (view) => {
    navigation.query = `search=school&status=Published&page=2&routeId=route-1${view}`;
    render(<RouteManagement />);

    expect(screen.getByText('Routes table')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Route summary')).not.toBeInTheDocument();
    expect(navigation.replace).toHaveBeenCalledWith(
      '/transport/routeManagement?search=school&status=Published&page=2',
      { scroll: false }
    );
  }
);

it('keeps View Route links and opens Edit Route with the list criteria', () => {
  permission.names.push('Transport.RouteManagement.Add');
  navigation.query = 'search=school&page=2&routeId=route-1&view=summary';
  render(<RouteManagement />);

  expect(screen.getByText('Routes table')).toBeInTheDocument();
  expect(screen.getByText('Route summary')).toBeInTheDocument();
  expect(navigation.replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Edit route' }));
  expect(navigation.replace).toHaveBeenCalledWith(
    '/transport/routeManagement?search=school&page=2&setup=route-1',
    { scroll: false }
  );
});
