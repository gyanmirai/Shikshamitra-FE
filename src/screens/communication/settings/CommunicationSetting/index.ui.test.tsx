import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { render, screen } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';

import CommunicationSettingPage from './index';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  list: vi.fn(),
  rowActions: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: Pick<RootState, 'auth'>) => unknown) =>
    selector({
      auth: { permissionsInitialized: true, permissions: mocks.permissions } as RootState['auth'],
    }),
}));
vi.mock('src/redux/communication/setting/catalogSettingsApi', () => ({
  useGetCommunicationSettingListQuery: mocks.list,
  useCreateCommunicationSettingMutation: () => [vi.fn()],
  useUpdateCommunicationSettingMutation: () => [vi.fn()],
  useChangeCommunicationSettingMutation: () => [vi.fn(), {}],
}));
vi.mock('src/sections/error', () => ({ View403: () => <p>Access denied</p> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => null }));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action?: ReactNode }) => (
    <header>
      <h1>{heading}</h1>
      {action}
    </header>
  ),
}));
vi.mock('./CommunicationSettingForm', () => ({ CommunicationSettingForm: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: IData[] }) => (
    <div>
      {data.map((row) => (
        <div key={row.id}>
          {columns.map((column) => (
            <div
              key={column.id}
              data-column={column.id}
              data-sticky-position={column.sticky ? column.stickyPosition : undefined}
            >
              {column.render ? column.render(row[column.id], row) : row[column.id]}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({
    actions,
    directActionLimit,
  }: {
    actions: AdaptiveThreeDotsAction[];
    directActionLimit: number;
  }) => {
    mocks.rowActions(
      actions.map(({ id }) => id),
      directActionLimit
    );
    return (
      <div>
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            disabled={action.disabled}
            aria-label={action.ariaLabel}
            title={typeof action.tooltip === 'string' ? action.tooltip : undefined}
          >
            {action.label}
          </button>
        ))}
      </div>
    );
  },
}));

const visibility = [
  'ShikshaMitra.Module.Communication',
  'ShikshaMitra.Module.Communication.Settings',
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = [];
  mocks.list.mockReturnValue({
    currentData: {
      items: [
        {
          id: 'used-priority',
          name: 'Normal',
          isActive: true,
          isDefault: true,
          badgeColor: 'blue',
          canDelete: false,
        },
      ],
      totalCount: 1,
    },
  });
});

function grant(...names: string[]) {
  mocks.permissions = names.map((name) => ({ name, isGranted: true }));
}

describe('Communication settings route and action guards', () => {
  it('does not load management rows with Provider Settings access alone', () => {
    grant(...visibility, 'Communication.Settings.ProviderSettings.View');
    render(<CommunicationSettingPage kind="priorities" />);
    expect(screen.getByText('Access denied')).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('does not render management rows when Settings visibility is missing', () => {
    grant(visibility[0], 'Communication.Settings.EventType.View');
    render(<CommunicationSettingPage kind="event-types" />);
    expect(screen.getByText('Access denied')).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('makes a view grant read-only', () => {
    grant(...visibility, 'Communication.Settings.Priority.View');
    render(<CommunicationSettingPage kind="priorities" />);
    expect(screen.getByRole('heading', { name: 'Priority' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Default priority' })).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ kind: 'priorities' }), {
      refetchOnMountOrArgChange: true,
    });
    expect(screen.queryByRole('button', { name: 'Add Priority' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Normal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Normal' })).not.toBeInTheDocument();
  });

  it('shows the subject-style color bar beside the priority name', () => {
    grant(...visibility, 'Communication.Settings.Priority.View');
    const { container } = render(<CommunicationSettingPage kind="priorities" />);
    const name = screen.getByText('Normal').closest('[data-column="name"]');
    const indicator = name?.querySelector('span[aria-hidden="true"]');
    expect(indicator).toHaveStyle({
      width: '3px',
      height: '20px',
      backgroundColor: priorityBadgeColors.blue,
    });
    expect(container.querySelector('[data-column="rank"]')).toBeNull();
  });

  it('allows an editor to archive while keeping Delete disabled after use', () => {
    grant(
      ...visibility,
      ...['View', 'Add', 'Delete'].map((action) => `Communication.Settings.Priority.${action}`)
    );
    render(<CommunicationSettingPage kind="priorities" />);
    expect(screen.getByRole('button', { name: 'Archive Normal' })).toBeEnabled();
    const remove = screen.getByRole('button', { name: 'Delete Normal' });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAttribute('title', 'This entry has been used and can only be archived.');
    expect(mocks.rowActions).toHaveBeenCalledWith(['edit', 'status', 'delete'], 3);
  });

  it.each([
    ['announcement-types', 'AnnouncementType', 'Announcement Type'],
    ['event-types', 'EventType', 'Event Type'],
    ['holiday-types', 'HolidayType', 'Holiday Type'],
    ['priorities', 'Priority', 'Priority'],
  ] as const)('uses the shared settings controls for %s', (kind, permission, title) => {
    grant(
      ...visibility,
      ...['View', 'Add', 'Delete'].map((action) => `Communication.Settings.${permission}.${action}`)
    );
    mocks.list.mockReturnValue({
      currentData: {
        items: [
          { id: 'event', name: 'Workshop', isActive: true, isDefault: false, canDelete: true },
        ],
        totalCount: 1,
      },
    });
    render(<CommunicationSettingPage kind={kind} />);
    expect(screen.getByRole('button', { name: `Add ${title}` })).toHaveTextContent(
      new RegExp(`^${title}$`)
    );
    expect(mocks.rowActions).toHaveBeenCalledWith(['edit', 'status', 'delete'], 3);
    expect(screen.queryByRole('button', { name: 'Set as default' })).not.toBeInTheDocument();
    expect(screen.getByText('Active').closest('[data-column="isActive"]')).toHaveAttribute(
      'data-sticky-position',
      'right'
    );
    expect(
      screen.queryByRole('img', { name: `Default ${title.toLowerCase()}` })
    ).not.toBeInTheDocument();
  });
});
