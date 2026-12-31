import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { SetupGuideEmbeddingProvider } from 'src/components/setup-flow/setup-guide-embedding';

import NotificationChannelsSettings from './index';

const { query, update, refetch, canSave } = vi.hoisted(() => ({
  query: vi.fn(),
  update: vi.fn(),
  refetch: vi.fn(),
  canSave: vi.fn(),
}));

vi.mock('react-redux', () => ({ useSelector: () => canSave() }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action: React.ReactNode }) => (
    <header>
      <h1>{heading}</h1>
      {action}
    </header>
  ),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/communication/setting/notificationChannelSettingsApi', () => ({
  useGetNotificationChannelSettingsQuery: () => query(),
  useUpdateNotificationChannelSettingsMutation: () => [update],
}));

beforeEach(() => {
  vi.clearAllMocks();
  canSave.mockReturnValue(true);
  query.mockReturnValue({ currentData: [3], refetch });
  update.mockImplementation((channels) => ({ unwrap: async () => channels }));
});

it('shows SMS as unavailable and saves the selected supported channels together from the header', async () => {
  render(<NotificationChannelsSettings />);

  expect(screen.getByRole('heading', { name: 'Notification Channels' })).toBeInTheDocument();
  expect(screen.getByRole('banner')).toContainElement(
    screen.getByRole('button', { name: 'Reset' })
  );
  expect(screen.getByRole('banner')).toContainElement(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getAllByRole('switch')).toHaveLength(4);
  expect(screen.getByRole('switch', { name: 'In-App' })).toBeChecked();
  expect(screen.getByRole('switch', { name: 'WhatsApp' })).not.toBeChecked();
  const sms = screen.getByRole('switch', { name: 'SMS' });
  expect(sms).toBeDisabled();
  expect(sms).not.toBeChecked();
  expect(sms).toHaveAccessibleDescription('SMS delivery is currently unavailable.');
  fireEvent.click(screen.getByRole('switch', { name: 'Email' }));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(update).toHaveBeenCalledWith([3, 2]));
  expect(sms).not.toBeChecked();
  expect(screen.getByRole('switch', { name: 'Email' })).toBeChecked();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

it('resets the draft to the latest saved selection without making another request', async () => {
  const user = userEvent.setup();
  render(<NotificationChannelsSettings />);

  const reset = screen.getByRole('button', { name: 'Reset' });
  const whatsApp = screen.getByRole('switch', { name: 'WhatsApp' });
  const email = screen.getByRole('switch', { name: 'Email' });

  expect(reset).toBeDisabled();
  await user.click(whatsApp);
  expect(reset).toBeEnabled();
  expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(update).toHaveBeenCalledExactlyOnceWith([3, 0]));
  await waitFor(() => {
    expect(whatsApp).toBeEnabled();
    expect(reset).toBeDisabled();
  });

  await user.click(whatsApp);
  await user.click(email);
  expect(reset).toBeEnabled();
  await user.click(reset);

  expect(whatsApp).toBeChecked();
  expect(email).not.toBeChecked();
  expect(reset).toBeDisabled();
  expect(update).toHaveBeenCalledExactlyOnceWith([3, 0]);
});

it('does not carry a legacy enabled SMS selection into a settings save', async () => {
  query.mockReturnValue({ currentData: [1, 3], refetch });
  render(<NotificationChannelsSettings />);

  const sms = screen.getByRole('switch', { name: 'SMS' });
  expect(sms).toBeDisabled();
  expect(sms).not.toBeChecked();
  fireEvent.click(screen.getByRole('switch', { name: 'Email' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(update).toHaveBeenCalledExactlyOnceWith([3, 2]));
});

it('requires at least one notification channel before saving', async () => {
  const user = userEvent.setup();
  render(<NotificationChannelsSettings />);

  const save = screen.getByRole('button', { name: 'Save' });
  await user.click(screen.getByRole('switch', { name: 'In-App' }));

  const error = await screen.findByRole('alert');
  expect(error).toHaveTextContent('Select at least one notification channel.');
  expect(
    screen.getByRole('group', { name: 'Available notification channels' })
  ).toHaveAccessibleDescription('Select at least one notification channel.');
  await user.click(save);
  await waitFor(() => expect(save).toBeEnabled());
  expect(update).not.toHaveBeenCalled();

  await user.click(screen.getByRole('switch', { name: 'Email' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  await user.click(save);
  await waitFor(() => expect(update).toHaveBeenCalledExactlyOnceWith([2]));
});

it('shows an empty saved selection and protects it when the user has view-only access', () => {
  query.mockReturnValue({ currentData: [], refetch });
  canSave.mockReturnValue(false);
  render(<NotificationChannelsSettings />);

  screen.getAllByRole('switch').forEach((channel) => {
    expect(channel).not.toBeChecked();
    expect(channel).toBeDisabled();
  });
  expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});

it('allows retrying a failed load without saving an empty selection', () => {
  query.mockReturnValue({ isError: true, refetch });
  render(<NotificationChannelsSettings />);

  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('keeps the channel save action connected to its form when embedded in the setup guide', async () => {
  const actionContainer = document.createElement('div');
  document.body.append(actionContainer);
  const report = vi.fn();
  try {
    render(
      <SetupGuideEmbeddingProvider onEditorOpenChange={report} actionContainer={actionContainer}>
        <NotificationChannelsSettings />
      </SetupGuideEmbeddingProvider>
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Email' }));
    expect(report).toHaveBeenLastCalledWith(true);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(actionContainer).toContainElement(save);
    expect(save.closest('form')).toBeNull();
    fireEvent.click(save);
    await waitFor(() => expect(update).toHaveBeenCalledWith([3, 2]));
    await waitFor(() => expect(report).toHaveBeenLastCalledWith(false));
  } finally {
    actionContainer.remove();
  }
});
