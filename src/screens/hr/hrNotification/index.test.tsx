import { vi, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';

import HRNotificationScreen from './index';

vi.mock('src/components/custom-tabs', async () => ({
  CustomTabs: (await import('@mui/material')).Tabs,
}));
vi.mock('src/hooks/use-search-param', () => ({
  useSearchParam: () => [{ tab: 'retired' }, vi.fn()],
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/form-slider', () => ({
  FormSlider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('./Components/EmployeeNoticationManagement', () => ({
  default: () => <div>Staff notifications</div>,
}));
vi.mock('./Components/AttendanceLeaveNotificationManagement', () => ({
  default: () => <div>Attendance notifications</div>,
}));

it('opens the default staff panel when a notification bookmark has an unknown tab', () => {
  renderWithProviders(<HRNotificationScreen />);
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Staff notifications');
  expect(screen.getByRole('tab', { name: 'Staff' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Staff');
});
