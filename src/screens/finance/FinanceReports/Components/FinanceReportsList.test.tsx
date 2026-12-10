import type { FinanceReportExport } from 'src/redux/finance/reports/financeReportsApi';

import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';

import FinanceReportsList from './FinanceReportsList';

const { history, downloadState, download } = vi.hoisted(() => ({
  history: vi.fn(),
  downloadState: { isLoading: false, originalArgs: undefined as string | undefined, reset: vi.fn() },
  download: vi.fn(),
}));

vi.mock('src/redux/finance/reports/financeReportsApi', () => ({
  useGetFinanceReportOptionsQuery: () => ({}),
  useGetFinanceReportExportsQuery: history,
  useDownloadFinanceReportMutation: () => [download, downloadState],
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('./FinanceAiReportDrawer', () => ({ FinanceAiReportDrawer: () => null }));
vi.mock('./FinanceReportWorkspace', () => ({ FinanceReportWorkspace: () => null }));

const theme = createTheme(defaultSettings);
const report: FinanceReportExport = {
  jobId: 'completed-report',
  reportType: 'Outstanding fees and ageing',
  format: 'pdf',
  status: 'Completed',
  createdAt: '2026-12-10T11:54:46+05:30',
  completedAt: '2026-12-10T11:54:57+05:30',
  expiresAt: '2026-12-17T11:54:46+05:30',
};
const nextReport: FinanceReportExport = {
  ...report,
  jobId: 'next-report',
  reportType: 'Fee demand and collection summary',
};
const page = () => (
  <ThemeProvider theme={theme}>
    <FinanceReportsList />
  </ThemeProvider>
);
const table = () => screen.getByRole('table', { name: 'Generated finance reports table' });
const downloadButton = () => within(table()).getByRole('button', {
  name: 'Download Outstanding fees and ageing',
});

beforeEach(() => {
  history.mockReset();
  download.mockReset();
  downloadState.isLoading = false;
  downloadState.originalArgs = undefined;
});

it('keeps sticky skeleton columns in place until the first history response', () => {
  history.mockReturnValue({ isLoading: true, isFetching: true });
  renderWithProviders(page());

  expect(table()).toHaveAttribute('aria-busy', 'true');
  const actionPlaceholder = table().querySelector('tbody tr td:last-child');
  expect(actionPlaceholder).toHaveStyle({ position: 'sticky', right: '0px' });
  expect(actionPlaceholder?.querySelector('.MuiSkeleton-root')).toBeVisible();
  expect(screen.queryByText('No reports have been generated yet.')).not.toBeInTheDocument();
});

it('shows Download in the completed row on its first render and keeps it during a poll', () => {
  history.mockReturnValue({ isLoading: true, isFetching: true });
  const view = renderWithProviders(page());

  history.mockReturnValue({
    currentData: [report, { ...nextReport, status: 'Running' }],
    isFetching: true,
    refetch: vi.fn(),
  });
  view.rerender(page());

  expect(table()).toHaveAttribute('aria-busy', 'true');
  expect(table().querySelector('tbody .MuiSkeleton-root')).not.toBeInTheDocument();
  expect(downloadButton().closest('td')).toHaveStyle({ position: 'sticky', right: '0px' });
  expect(within(table()).getByText('Generating')).toBeVisible();
  expect(within(table()).queryByRole('button', {
    name: 'Download Fee demand and collection summary',
  })).not.toBeInTheDocument();

  history.mockReturnValue({ currentData: [report, nextReport], isFetching: false });
  view.rerender(page());

  expect(within(table()).getByRole('button', {
    name: 'Download Fee demand and collection summary',
  })).toBeEnabled();
});

it('shows download progress on the requested report', () => {
  history.mockReturnValue({ currentData: [report, nextReport] });
  downloadState.isLoading = true;
  downloadState.originalArgs = report.jobId;
  renderWithProviders(page());

  expect(downloadButton()).toBeDisabled();
  expect(within(downloadButton()).getByRole('progressbar')).toBeVisible();
  expect(within(table()).getAllByRole('progressbar')).toHaveLength(1);
});
