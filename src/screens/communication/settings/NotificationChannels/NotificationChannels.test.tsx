import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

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
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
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

it('shows four independent choices, defaults to In-App and saves the selected channels together', async () => {
  render(<NotificationChannelsSettings />);

  expect(screen.getByRole('heading', { name: 'Notification Channels' })).toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  expect(screen.getByRole('checkbox', { name: 'In-App' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'WhatsApp' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'SMS' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Email' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(update).toHaveBeenCalledWith([1, 3, 2]));
  expect(screen.getByRole('checkbox', { name: 'SMS' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeChecked();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

it('shows an empty saved selection and protects it when the user has view-only access', () => {
  query.mockReturnValue({ currentData: [], refetch });
  canSave.mockReturnValue(false);
  render(<NotificationChannelsSettings />);

  screen.getAllByRole('checkbox').forEach((checkbox) => {
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toBeDisabled();
  });
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});

it('allows retrying a failed load without saving an empty selection', () => {
  query.mockReturnValue({ isError: true, refetch });
  render(<NotificationChannelsSettings />);

  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});
