import { vi, it, expect } from 'vitest';
import { redirect } from 'next/navigation';
import { screen } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';
import AttendanceNotificationBookmark from 'src/app/(auth-route)/hr/(Attendance-Leave-Management)/attendance-notification/page';

import HRNotificationScreen from './index';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useSearchParams: () => new URLSearchParams('tab=retired&deliveryStatus=PENDING'),
}));
vi.mock('src/components/custom-tabs', async () => ({
  CustomTabs: (await import('@mui/material')).Tabs,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/form-slider', () => ({
  FormSlider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('./Components/EmployeeNoticationManagement', () => ({
  default: () => <div>Staff notifications</div>,
}));
vi.mock('./Components/hr-event-settings', () => ({ default: () => <div>HR events</div> }));
vi.mock('./Components/AttendanceLeaveNotificationManagement', () => ({
  default: () => <div>Attendance notifications</div>,
}));

it('opens the default events panel when a notification bookmark has an unknown tab', () => {
  renderWithProviders(<HRNotificationScreen />);
  expect(screen.getByRole('tabpanel')).toHaveTextContent('HR events');
  expect(screen.getByRole('tab', { name: 'HR Events' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel')).toHaveAccessibleName('HR Events');
  expect(screen.getByRole('tab', { name: 'Delivery History' })).toHaveAttribute(
    'href',
    '/hr/hr-notification?tab=deliveries&deliveryStatus=PENDING'
  );
  expect(screen.getByRole('tab', { name: 'Attendance' })).toHaveAttribute(
    'href',
    '/hr/hr-notification?tab=attendanceLeave&deliveryStatus=PENDING'
  );
  expect(screen.getByRole('tab', { name: 'HR Events' })).toHaveAttribute(
    'href',
    '/hr/hr-notification?tab=events&deliveryStatus=PENDING'
  );
});

it('redirects the former attendance history bookmark to the guarded attendance tab', () => {
  AttendanceNotificationBookmark();
  expect(redirect).toHaveBeenCalledWith('/hr/hr-notification?tab=attendanceLeave');
});
