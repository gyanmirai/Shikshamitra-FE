import type { ReactNode } from 'react';
import type { SetupFlowTask } from 'src/components/setup-flow';
import type { CommunicationSetupState } from 'src/redux/communication/setup/communicationSetupApi';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { useSetupGuideEmbedding } from 'src/components/setup-flow/setup-guide-embedding';

import CommunicationSetupWorkspace from './CommunicationSetupWorkspace';
import { communicationSetupSettings } from './communication-setup-catalog';

const mocks = vi.hoisted(() => ({
  search: '',
  save: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  query: {} as {
    currentData?: CommunicationSetupState;
    isFetching: boolean;
    isError: boolean;
    refetch: () => unknown;
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('src/redux/communication/setup/communicationSetupApi', () => ({
  useCommunicationSetupStateQuery: () => mocks.query,
  useSaveCommunicationSetupProgressMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({ confirmation: null }),
}));
vi.mock('src/layouts/components/global-academic-search', () => ({
  default: () => <div>Academic year</div>,
}));
vi.mock('src/screens/academic/components/academic-insights', () => ({
  AcademicInsights: () => <button type="button">View full insights</button>,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/setup-flow', () => ({
  SetupFlowShell: ({
    children,
    footer,
    tasks = [],
    activeTaskKey,
    onTask,
    disabled,
  }: {
    children: ReactNode;
    footer: ReactNode;
    tasks?: readonly SetupFlowTask[];
    activeTaskKey?: string | null;
    onTask?: (key: string) => void;
    disabled: boolean;
  }) => (
    <>
      <nav aria-label="Setup tasks">
        {tasks.map((task) => (
          <button
            type="button"
            key={task.key}
            aria-current={task.key === activeTaskKey ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onTask?.(task.key)}
          >
            {task.title}
          </button>
        ))}
      </nav>
      <main>{children}</main>
      <footer>{footer}</footer>
    </>
  ),
}));
vi.mock('src/screens/communication/settings/CommunicationSetting', () => ({
  default: function Catalog({ kind }: { kind: string }) {
    const { setEditorOpen } = useSetupGuideEmbedding();
    return (
      <div>
        <p>{kind} manager</p>
        <button type="button" onClick={() => setEditorOpen?.(true)}>
          Open editor
        </button>
        <button type="button" onClick={() => setEditorOpen?.(false)}>
          Close editor
        </button>
      </div>
    );
  },
}));

const state: CommunicationSetupState = {
  academicYearId: 'year-a',
  currentKey: 'announcement-types',
  concurrencyStamp: 'v1',
  reviewedAt: null,
  deferredKeys: [],
  checks: communicationSetupSettings.map(({ key }) => ({
    key,
    configured: key === 'notification-channels',
  })),
};
const scope = { tenantCacheKey: 'tenant:user', academicYearId: 'year-a' };
const theme = createTheme(defaultSettings);
const store = configureStore({ reducer: { confirmPopup } });

function renderGuide(visible = [...communicationSetupSettings]) {
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CommunicationSetupWorkspace
          scope={scope}
          visible={visible}
          returnTo="/communication/dashboard"
        />
      </ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = '';
  mocks.query = { currentData: state, isFetching: false, isError: false, refetch: vi.fn() };
  mocks.save.mockImplementation(() => ({ unwrap: async () => state }));
});

it('shows the task list and mobile tabs and guards navigation while the editor is open', async () => {
  renderGuide();
  const navigation = within(screen.getByRole('navigation', { name: 'Setup tasks' }));
  expect(navigation.getAllByRole('button').map((item) => item.textContent)).toEqual([
    'Announcement Type',
    'Event Type',
    'Meeting Type',
    'Notification Channels',
  ]);
  expect(navigation.getByRole('button', { name: 'Announcement Type' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  expect(screen.getAllByRole('tab', { hidden: true }).map((tab) => tab.textContent)).toEqual([
    'Announcement Type',
    'Event Type',
    'Meeting Type',
    'Notification Channels',
  ]);
  await screen.findByText('announcement-types manager');
  fireEvent.click(screen.getByRole('button', { name: 'Open editor' }));
  expect(navigation.getByRole('button', { name: 'Event Type' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save & continue' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Exit setup' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Close editor' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save & continue' }));
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith({
      scope,
      progress: {
        concurrencyStamp: 'v1',
        currentKey: 'event-types',
        deferredKeys: [],
        finishReview: false,
      },
    })
  );
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith(
      '/communication/setup?guideYear=year-a&setting=event-types',
      { scroll: false }
    )
  );
});

it('preserves the permitted task list and persists a selected setting through the same guide action', async () => {
  renderGuide(
    communicationSetupSettings.filter(
      ({ key }) => key === 'announcement-types' || key === 'meeting-types'
    )
  );
  const navigation = within(screen.getByRole('navigation', { name: 'Setup tasks' }));
  expect(navigation.queryByRole('button', { name: 'Event Type' })).not.toBeInTheDocument();
  fireEvent.click(navigation.getByRole('button', { name: 'Meeting Type' }));
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith({
      scope,
      progress: {
        concurrencyStamp: 'v1',
        currentKey: 'meeting-types',
        deferredKeys: [],
        finishReview: false,
      },
    })
  );
});

it('restricts the review to visible settings and persists completion', async () => {
  mocks.search = 'guideYear=year-a&setting=review';
  renderGuide(communicationSetupSettings.filter(({ key }) => key === 'notification-channels'));
  expect(screen.getByRole('heading', { name: 'Review & Finish' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Review Notification Channels' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Review Group Management' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Finish review' }));
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith({
      scope,
      progress: {
        concurrencyStamp: 'v1',
        currentKey: 'review',
        deferredKeys: [],
        finishReview: true,
      },
    })
  );
});
