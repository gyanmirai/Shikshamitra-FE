import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { StudentTransportProfilePanel } from './index';

import type { StudentTransportAssignmentView, StudentTransportProfilePanelProps } from './types';

const activeAssignment: StudentTransportAssignmentView = {
  id: 'assignment-1',
  status: 'active',
  route: 'Vesu – City Light',
  service: 'Pickup & Drop',
  effectiveFrom: '01/04/2026',
  journeys: [
    {
      direction: 'pickup',
      from: 'City Light Stop',
      to: 'School',
      departureTime: '07:15 AM',
      arrivalTime: '08:00 AM',
      status: 'Dropped off',
      actualDetail: 'Dropped off at 08:02 AM',
      vehicle: 'GJ05 AB 1234',
      driver: 'Ramesh Patel',
      conductor: 'Mahesh Shah',
      seat: '12',
    },
    { direction: 'drop', from: 'School', to: 'Vesu Circle Stop', departureTime: '02:00 PM' },
  ],
};

const theme = createTheme(defaultSettings);

function renderPanel(props: StudentTransportProfilePanelProps) {
  return render(
    <ThemeProvider theme={theme}>
      <StudentTransportProfilePanel {...props} />
    </ThemeProvider>
  );
}

it('renders a first-use empty state and only the authorized creation action', () => {
  const onNewRequest = vi.fn();
  renderPanel({ data: { history: [] }, actions: { onNewRequest } });

  expect(screen.getByText('No transport assigned')).toBeVisible();
  expect(screen.getByText('No transport history')).toBeVisible();
  expect(screen.queryByText('Pickup Journey')).toBeNull();
  expect(screen.queryByText('Transport Fee')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'New transport request' }));
  expect(onNewRequest).toHaveBeenCalledOnce();
});

it('shows a pending request and estimate instead of implying an active journey or fee', () => {
  const onReviewRequest = vi.fn();
  const onNewRequest = vi.fn();
  renderPanel({
    data: {
      request: {
        id: 'request-1',
        status: 'Pending',
        reference: 'TRQ-0042',
        service: 'Pickup & Drop',
        pickupStop: 'City Light Stop',
        dropStop: 'Vesu Circle Stop',
        estimatedFare: { amount: 800, period: 'month', model: 'Stop-Based' },
      },
    },
    actions: { onReviewRequest, onNewRequest },
  });

  expect(screen.getByText('Not assigned')).toBeVisible();
  expect(screen.getByText('Pending')).toBeVisible();
  expect(screen.getByText('TRQ-0042')).toBeVisible();
  expect(screen.getByText('Estimated Fare')).toBeVisible();
  expect(screen.getByText(/800/)).toBeVisible();
  expect(screen.queryByText('Pickup Journey')).toBeNull();
  expect(screen.queryByText('Finance status')).toBeNull();
  expect(screen.queryByRole('button', { name: 'New transport request' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
  expect(onReviewRequest).toHaveBeenCalledWith('request-1');
});

it('presents only recorded journey outcomes and the permitted assignment actions', async () => {
  const onTransferRoute = vi.fn();
  const onChangeStop = vi.fn();
  renderPanel({
    data: { assignment: activeAssignment },
    actions: { onTransferRoute, onChangeStop },
  });

  expect(screen.getByText('Pickup Journey')).toBeVisible();
  expect(screen.getByText('Drop Journey')).toBeVisible();
  expect(screen.getByText('Dropped off at 08:02 AM')).toBeVisible();
  expect(screen.getByText('Planned 02:00 PM')).toBeVisible();
  expect(screen.queryByText('Scheduled')).toBeNull();
  expect(screen.queryByText('No pending issues')).toBeNull();
  expect(screen.queryByText('Transport Fee')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Transfer route' }));
  expect(onTransferRoute).toHaveBeenCalledWith('assignment-1');
  fireEvent.click(screen.getByRole('button', { name: 'More transport service actions' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Change pickup/drop stop' }));
  expect(onChangeStop).toHaveBeenCalledWith('assignment-1');
  expect(screen.queryByRole('menuitem', { name: 'Discontinue transport' })).toBeNull();
});

it('keeps the active assignment visible when a further request is on hold', () => {
  renderPanel({
    data: {
      assignment: activeAssignment,
      request: { id: 'request-2', status: 'hold', service: 'Pickup', route: 'Upcoming route' },
      upcomingAssignment: {
        ...activeAssignment,
        id: 'assignment-2',
        status: 'scheduled',
        route: 'Future route',
        journeys: [],
      },
    },
  });

  expect(screen.getByText('Active')).toBeVisible();
  expect(screen.getByText('Vesu – City Light')).toBeVisible();
  expect(screen.getByText('Upcoming Transport Service')).toBeVisible();
  expect(screen.getByText('Future route')).toBeVisible();
  expect(screen.getByText('On hold')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Review request' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Transfer route' })).toBeNull();
});

it('shows the unavailable discontinue action without allowing a mutation', async () => {
  renderPanel({
    data: { assignment: activeAssignment },
    actions: {
      onChangeStop: vi.fn(),
      discontinueUnavailableReason:
        'Finance fee assignment view and stop-service permissions are required.',
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'More transport service actions' }));
  expect(await screen.findByRole('menuitem', { name: 'Discontinue transport' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
});

it('opens the permitted discontinue action and hides conflicting actions after an end is scheduled', async () => {
  const onDiscontinue = vi.fn();
  const actions = { onDiscontinue, onTransferRoute: vi.fn(), onChangeStop: vi.fn() };
  const first = renderPanel({ data: { assignment: activeAssignment }, actions });
  fireEvent.click(screen.getByRole('button', { name: 'More transport service actions' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Discontinue transport' }));
  expect(onDiscontinue).toHaveBeenCalledWith(activeAssignment.id);
  first.unmount();
  renderPanel({
    data: { assignment: { ...activeAssignment, lastServiceDate: '28/12/2026' } },
    actions,
  });
  expect(screen.getByText('Active')).toBeVisible();
  expect(screen.getByText('End scheduled')).toBeVisible();
  expect(screen.getByText('28/12/2026')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Transfer route' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'More transport service actions' })).toBeNull();
});

it('keeps loading, access denied and failed reads distinct from a successful empty result', () => {
  const onRetry = vi.fn();
  const rendered = renderPanel({ isLoading: true });
  expect(screen.getByRole('status', { name: 'Loading transport profile' })).toBeVisible();
  expect(screen.queryByText('No transport assigned')).toBeNull();

  rendered.rerender(
    <ThemeProvider theme={theme}>
      <StudentTransportProfilePanel error onRetry={onRetry} />
    </ThemeProvider>
  );
  expect(screen.getByText('Transport information could not be loaded.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledOnce();
  expect(screen.queryByText('No transport assigned')).toBeNull();

  rendered.rerender(
    <ThemeProvider theme={theme}>
      <StudentTransportProfilePanel accessDenied data={{ assignment: activeAssignment }} />
    </ThemeProvider>
  );
  expect(
    screen.getByText('Transport information is not available with your current access.')
  ).toBeVisible();
  expect(screen.queryByText('Vesu – City Light')).toBeNull();
});
