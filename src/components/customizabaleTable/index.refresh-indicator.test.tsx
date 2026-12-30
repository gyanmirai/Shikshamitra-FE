import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import CustomizableTable from '.';
import { TableRefreshIndicatorContext } from './refresh-indicator-context';

import type { ICustomizableTableProps } from './types';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const theme = createTheme(defaultSettings);
function table(props: Partial<ICustomizableTableProps> = {}) {
  return (
    <ThemeProvider theme={theme}>
      <CustomizableTable
        tableId="refresh-indicator"
        tableTitle="Admission Inquiries"
        columns={[{ id: 'name', label: 'Applicant' }]}
        data={[{ id: 'inquiry-one', name: 'Saved applicant' }]}
        showToolbar={false}
        isRefreshing
        noDataText="No admission inquiries"
        {...props}
      />
    </ThemeProvider>
  );
}

it('builds row details only when the user expands that row', () => {
  const details = vi.fn((row) => <div>Details for {row.name}</div>);
  renderWithProviders(
    table({
      isRefreshing: false,
      columns: [{ id: 'name', label: 'Applicant', children: details }],
      data: [{ id: 'one', name: 'First' }, { id: 'two', name: 'Second' }],
    })
  );
  expect(details).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Expand row 2' }));
  expect(screen.getByText('Details for Second')).toBeVisible();
  expect(details).not.toHaveBeenCalledWith(expect.objectContaining({ id: 'one' }));
});

it('shows body skeletons by default when refreshing saved rows', () => {
  renderWithProviders(table());
  const body = screen.getByRole('table');
  expect(body.querySelector('tbody .MuiSkeleton-root')).toBeVisible();
  expect(screen.getByText('Applicant')).toBeVisible();
  expect(screen.getByText('Dense')).toBeVisible();
  expect(screen.queryByText('Saved applicant')).not.toBeInTheDocument();
  expect(screen.queryByText('1–1 of 1')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(body).toHaveAttribute('aria-busy', 'true');
});

it('shows skeletons over a cached empty result until the refresh settles', () => {
  const view = renderWithProviders(table({ data: [] }));
  expect(screen.getByRole('table').querySelector('tbody .MuiSkeleton-root')).toBeVisible();
  expect(screen.queryByText('No admission inquiries')).not.toBeInTheDocument();
  expect(screen.queryByText('0–0 of 0')).not.toBeInTheDocument();

  view.rerender(table({ data: [], isRefreshing: false }));
  expect(screen.getByText('No admission inquiries')).toBeVisible();
  expect(screen.getByRole('table').querySelector('tbody .MuiSkeleton-root')).not.toBeInTheDocument();
});

it('overlays the refresh indicator at the top when linear feedback is explicitly enabled', () => {
  renderWithProviders(table({ refreshIndicator: 'linear' }));
  const progress = screen.getByRole('progressbar', { name: 'Refreshing Admission Inquiries' });
  expect(progress).toBeVisible();
  expect(progress).toHaveStyle({ position: 'absolute', top: '0px' });
  expect(document.querySelector('.MuiSkeleton-root')).not.toBeInTheDocument();
  expect(screen.getByText('Saved applicant')).toBeVisible();
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
});

it('clears refresh feedback after the request settles', () => {
  const view = renderWithProviders(table());
  view.rerender(table({ isRefreshing: false }));
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
  expect(screen.getByText('Saved applicant')).toBeVisible();
});

it('can retain busy rows without rendering a refresh loader', () => {
  const view = renderWithProviders(table({ refreshIndicator: 'none' }));
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Saved applicant')).toBeVisible();
  expect(screen.getByText('Dense')).toBeVisible();

  view.rerender(table({ refreshIndicator: 'none', isRefreshing: false }));
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
  expect(screen.getByText('Saved applicant')).toBeVisible();
});

it('keeps initial skeletons and prioritizes the workspace refresh policy over a linear bar', () => {
  const scopedTable = (props: Partial<ICustomizableTableProps> = {}) => (
    <TableRefreshIndicatorContext.Provider value="none">
      {table({ refreshIndicator: 'linear', ...props })}
    </TableRefreshIndicatorContext.Provider>
  );
  const view = renderWithProviders(scopedTable({ data: [], isLoading: true }));
  expect(screen.getByRole('table').querySelector('tbody .MuiSkeleton-root')).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

  view.rerender(scopedTable());
  expect(screen.getByText('Saved applicant')).toBeVisible();
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('renders the toolbar actions without a reserved refresh slot', () => {
  renderWithProviders(table({ refreshIndicator: 'none', showToolbar: true, showColumns: true }));
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.queryByTestId('table-refresh-slot')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('centers the export spinner in the disabled button while keeping the action label', () => {
  const props = { showToolbar: true, showExport: true, isRefreshing: false };
  const view = renderWithProviders(table({ ...props, exportBusy: true }));

  const exportButton = screen.getByRole('button', { name: 'Preparing export' });
  expect(exportButton).toBeDisabled();
  expect(exportButton).toHaveClass('MuiButton-loadingPositionCenter');
  expect(exportButton.querySelector('.MuiButton-loadingIndicator')).toContainElement(
    screen.getByRole('progressbar', { name: 'Preparing export' })
  );
  expect(exportButton).toHaveTextContent('Export');

  view.rerender(table(props));
  expect(screen.getByRole('button', { name: 'Export' })).toBe(exportButton);
  expect(exportButton).toBeEnabled();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('uses a compact spinner outside the table header when circular refresh feedback is enabled', () => {
  const view = renderWithProviders(table({ refreshIndicator: 'circular' }));
  const progress = screen.getByRole('progressbar', { name: 'Refreshing Admission Inquiries' });
  expect(progress).toHaveClass('MuiCircularProgress-root');
  expect(screen.getByRole('table')).not.toContainElement(progress);
  expect(progress.parentElement).toHaveAttribute('data-testid', 'table-refresh-slot');
  expect(document.querySelector('.MuiLinearProgress-root')).not.toBeInTheDocument();
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Saved applicant')).toBeVisible();
  expect(screen.getByText('Dense')).toBeVisible();

  view.rerender(table({ refreshIndicator: 'circular', isRefreshing: false }));
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
  expect(screen.getByText('Saved applicant')).toBeVisible();
});

it('keeps a standalone filter visible with the other toolbar controls disabled', () => {
  renderWithProviders(
    table({
      showToolbar: true,
      isSearch: false,
      isFilter: false,
      refreshIndicator: 'none',
      toolbarFilters: <button type="button">Filter by role</button>,
    })
  );

  expect(screen.getByRole('button', { name: 'Filter by role' })).toBeVisible();
});

it('keeps the refresh spinner in the toolbar without a green bar or header overlap', () => {
  renderWithProviders(table({ refreshIndicator: 'circular', showToolbar: true }));
  const progress = screen.getByRole('progressbar', { name: 'Refreshing Admission Inquiries' });
  expect(progress.parentElement).toHaveAttribute('data-testid', 'table-refresh-slot');
  expect(screen.getByRole('table')).not.toContainElement(progress);
  expect(document.querySelector('.MuiLinearProgress-root')).not.toBeInTheDocument();
});

it('keeps initial table skeleton ownership and avoids an empty-state flash', () => {
  renderWithProviders(table({ isLoading: true, data: [] }));
  expect(screen.getByRole('table').querySelector('tbody .MuiSkeleton-root')).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByText('No admission inquiries')).not.toBeInTheDocument();
});

it('shows a skeleton while an API-backed table is still loading its columns', () => {
  renderWithProviders(table({ isLoading: true, data: [], columns: [] }));
  expect(screen.getByRole('table').querySelector('tbody .MuiSkeleton-root')).toBeVisible();
});

it('does not mask a blocking error with refresh feedback', () => {
  renderWithProviders(table({ errorContent: 'Unable to load inquiries', data: [] }));
  expect(screen.getByText('Unable to load inquiries')).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});
