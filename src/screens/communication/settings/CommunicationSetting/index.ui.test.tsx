import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import CommunicationSettingPage from './index';
import { CommunicationSettingDecision } from './CommunicationSettingDecision';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  list: vi.fn(),
  rowActions: vi.fn(),
  change: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (state: Pick<RootState, 'auth' | 'confirmPopup'>) => unknown) =>
    selector({
      auth: { permissionsInitialized: true, permissions: mocks.permissions } as RootState['auth'],
      confirmPopup: { isChanges: false, currentRoute: '', nextRoute: '', dialog: false },
    }),
}));
vi.mock('src/redux/communication/setting/catalogSettingsApi', () => ({
  useGetCommunicationSettingListQuery: mocks.list,
  useCreateCommunicationSettingMutation: () => [vi.fn()],
  useUpdateCommunicationSettingMutation: () => [vi.fn()],
  useChangeCommunicationSettingMutation: () => [mocks.change, {}],
}));
vi.mock('src/sections/error', () => ({ View403: () => <p>Access denied</p> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => null }));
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
    directActionLimit?: number;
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
            onClick={action.onClick}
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
  mocks.change.mockReturnValue({ unwrap: vi.fn().mockResolvedValue(undefined) });
  mocks.list.mockReturnValue({
    refetch: vi.fn(),
    currentData: {
      items: [
        {
          id: 'used-event-type',
          name: 'Workshop',
          isActive: true,
          isDefault: true,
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
  it('keeps the default-delete confirmation mounted while checking replacement eligibility', async () => {
    const row = { id: 'default-type', name: 'Workshop', isActive: true, isDefault: true, canDelete: true };
    const options = { kind: 'event-types' as const, decision: { row, action: 'delete' as const }, title: 'Event Type', canChooseReplacement: true, onClose: vi.fn(), onSuccess: vi.fn(), onFailure: vi.fn() };
    mocks.list.mockReturnValue({ isFetching: true, refetch: vi.fn() });
    const view = render(<CommunicationSettingDecision {...options} />);
    const dialog = screen.getByRole('dialog', { name: 'Delete Workshop?' });
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete' });
    expect(within(dialog).getByRole('status')).toHaveTextContent('Checking active replacement options');
    expect(deleteButton).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(mocks.change).not.toHaveBeenCalled();
    mocks.list.mockReturnValue({ currentData: { items: [row], totalCount: 1 }, isFetching: false, refetch: vi.fn() });
    view.rerender(<CommunicationSettingDecision {...options} />);
    expect(screen.getByRole('dialog', { name: 'Delete Workshop?' })).toBe(dialog);
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    await waitFor(() => expect(mocks.change).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ kind: 'event-types', id: row.id, action: 'delete' })));
  });

  it('does not load management rows with Provider Settings access alone', () => {
    grant(...visibility, 'Communication.Settings.ProviderSettings.View');
    render(<CommunicationSettingPage kind="event-types" />);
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
    grant(...visibility, 'Communication.Settings.EventType.View');
    render(<CommunicationSettingPage kind="event-types" />);
    expect(screen.getByRole('heading', { name: 'Event Type' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Default event type' })).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ kind: 'event-types' }), {
      refetchOnMountOrArgChange: true,
    });
    expect(screen.queryByRole('button', { name: 'Add Event Type' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Workshop' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Workshop' })).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Archive Workshop' })).toBeDisabled();
  });

  it('confirms status changes while keeping Delete disabled after use', async () => {
    grant(
      ...visibility,
      ...['View', 'Add', 'Delete'].map((action) => `Communication.Settings.EventType.${action}`)
    );
    render(<CommunicationSettingPage kind="event-types" />);
    expect(screen.getByRole('switch', { name: 'Archive Workshop' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Set Workshop as default' })).toBeDisabled();
    const remove = screen.getByRole('button', { name: 'Delete Workshop' });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAttribute('title', 'This entry has been used and can only be archived.');
    expect(mocks.rowActions).toHaveBeenCalledWith(['edit', 'delete', 'set-default'], undefined);

    fireEvent.click(screen.getByRole('switch', { name: 'Archive Workshop' }));
    expect(screen.getByRole('dialog', { name: 'Archive Workshop?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive Workshop? information' })).toBeVisible();
    expect(mocks.change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.queryByRole('dialog', { name: 'Archive Workshop?' })).not.toBeInTheDocument();
    expect(mocks.change).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('switch', { name: 'Archive Workshop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(mocks.change).toHaveBeenCalledWith({
      kind: 'event-types',
      id: 'used-event-type',
      action: 'archive',
      reason: '',
    }));
  });

  it.each([
    ['announcement-types', 'AnnouncementType', 'Announcement Type'],
    ['event-types', 'EventType', 'Event Type'],
    ['meeting-types', 'MeetingType', 'Meeting Type'],
  ] as const)('confirms the default action for %s', async (kind, permission, title) => {
    grant(
      ...visibility,
      ...['View', 'Add', 'Delete'].map((action) => `Communication.Settings.${permission}.${action}`)
    );
    mocks.list.mockReturnValue({
      refetch: vi.fn(),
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
    expect(mocks.rowActions).toHaveBeenCalledWith(['edit', 'delete', 'set-default'], undefined);
    expect(screen.getByText('Active').closest('[data-column="isActive"]')).toHaveAttribute(
      'data-sticky-position',
      'right'
    );
    expect(
      screen.queryByRole('img', { name: `Default ${title.toLowerCase()}` })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Set Workshop as default' }));
    expect(screen.getByRole('dialog', { name: `Set Default ${title}` })).toBeInTheDocument();
    expect(mocks.change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Set as default' }));
    await waitFor(() => expect(mocks.change).toHaveBeenCalledWith({ kind, id: 'event', action: 'default' }));
  });
});
