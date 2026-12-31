import type { AuditLog } from '../types/auditLogs.types';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { CalendarAuditAction } from 'src/enums/academic-calendar';
import { defaultSettings } from 'src/components/settings/config-settings';

import AuditLogDetailsDrawer from './AuditLogDetailsDrawer';

const log: AuditLog = {
  id: 'calendar-audit-1',
  module: 'Academic',
  action: CalendarAuditAction.DayDeleted,
  actionLabel: 'Day Deleted',
  entityName: 'Diwali Vacation',
  entityType: 'Vacation',
  changedByUserId: 'user-1',
  changedByName: 'admin',
  changedByRole: 'Admin',
  timestamp: '2026-11-18T15:07:00Z',
  hasDiff: false,
};

it('shows one action heading and groups the actor and timestamp in the drawer header', () => {
  const close = vi.fn();
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AuditLogDetailsDrawer open log={log} onClose={close} />
    </ThemeProvider>
  );

  const header = screen.getByRole('heading', { name: log.actionLabel }).closest('header')!;
  expect(within(header).getAllByText(log.actionLabel)).toHaveLength(1);
  expect(header).toHaveTextContent('Diwali Vacation · Vacation');

  const metadata = within(within(header).getByLabelText('Audit record'));
  expect(metadata.getByText('Changed by')).toBeVisible();
  expect(metadata.getAllByText(/^admin$/i)).toHaveLength(1);
  expect(metadata.getByText('Recorded at')).toBeVisible();
  expect(metadata.getByText(/\d{2}-\d{2}-\d{4}/)).toHaveAttribute('datetime', log.timestamp);

  fireEvent.click(within(header).getByRole('button', { name: 'Close calendar audit details' }));
  expect(close).toHaveBeenCalledOnce();
});
