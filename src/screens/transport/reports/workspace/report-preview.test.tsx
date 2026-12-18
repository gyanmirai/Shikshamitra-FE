import type { TransportReportRequest } from 'src/redux/transport/report-workspace-api';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ReportPreview from './report-preview';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('src/redux/transport/report-workspace-api', () => ({
  usePreviewTransportReportWorkspaceQuery: query,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const request: TransportReportRequest = {
  reportType: 'RouteCapacity',
  academicYearId: 'year',
  format: 'excel',
};

it('shows the shared table preview, uses server column keys for sorting and queues the full result', () => {
  const data = {
    columns: [
      { key: 'route', label: 'Route' },
      { key: 'asof', label: 'Assignment as of' },
      { key: 'start', label: 'Start' },
      { key: 'completed', label: 'Completed at' },
      { key: 'available', label: 'Available seats', numeric: true },
    ],
    rows: [
      {
        route: 'Route 1',
        asof: '2026-12-18',
        start: '07:05',
        completed: '2026-12-18 16:35',
        available: '6',
      },
    ],
    totalCount: 22,
    summary: { 'Total available seats': 28 },
  };
  query.mockReturnValue({ data, currentData: data });
  const onQueue = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ReportPreview
        owner="school:user"
        title="Capacity"
        request={request}
        onQueue={onQueue}
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  const drawer = within(screen.getByRole('dialog', { name: 'Capacity' }));
  expect(drawer.getByRole('table', { name: 'Capacity preview' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: 'Route 1' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: '18-12-2026' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: '7:05 AM' })).toBeInTheDocument();
  expect(drawer.getByRole('cell', { name: '18-12-2026 4:35 PM' })).toBeInTheDocument();
  expect(drawer.getByText('Total available seats')).toBeInTheDocument();
  fireEvent.click(drawer.getByRole('button', { name: 'Go to next page' }));
  expect(query).toHaveBeenLastCalledWith(
    { owner: 'school:user', request: { ...request, skipCount: 10, maxResultCount: 10 } },
    { refetchOnMountOrArgChange: true }
  );
  fireEvent.click(drawer.getByRole('button', { name: 'Available seats' }));
  expect(query).toHaveBeenLastCalledWith(
    {
      owner: 'school:user',
      request: { ...request, skipCount: 0, maxResultCount: 10, sorting: 'available asc' },
    },
    { refetchOnMountOrArgChange: true }
  );
  fireEvent.click(drawer.getByRole('button', { name: 'Queue export' }));
  expect(onQueue).toHaveBeenCalledWith({ ...request, sorting: 'available asc' });
});
