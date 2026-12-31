import type { ReactElement } from 'react';
import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { it, vi, expect } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings';
import { screen, fireEvent, render as renderUI } from '@testing-library/react';

import { WorkflowRowActions } from './workflow-row-actions';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const theme = createTheme(defaultSettings);
const render = (ui: ReactElement) => renderUI(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const workflow = { id: 'one', name: 'Regular admission', status: 0 } as AdmissionWorkflow;
const props = () => ({
  workflow,
  canPublish: true,
  canEdit: true,
  canDelete: true,
  canCreateVersion: true,
  canArchive: true,
  canReopen: true,
  onPublish: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onCreateVersion: vi.fn(),
  onArchive: vi.fn(),
  onReopen: vi.fn(),
});

it('keeps Publish, Edit, and Delete direct without triggering row navigation', () => {
  const actions = props();
  const rowClick = vi.fn();
  render(
    <div role="button" tabIndex={0} onClick={rowClick} onKeyDown={vi.fn()}>
      <WorkflowRowActions {...actions} />
    </div>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(actions.onPublish).toHaveBeenCalledOnce();
  expect(rowClick).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Edit Regular admission' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Clone as Draft' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete Regular admission' })).toBeVisible();
});

it.each([0, 3, 5, 6] as const)('shows Publish for eligible status %s', (status) => {
  render(<WorkflowRowActions {...props()} workflow={{ ...workflow, status }} />);
  expect(screen.getByRole('button', { name: 'Publish' })).toBeVisible();
});

it.each([1, 2, 4, 7] as const)('does not offer Publish for status %s', (status) => {
  render(<WorkflowRowActions {...props()} workflow={{ ...workflow, status }} />);
  expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
});

it('does not expose Publish without its existing manage permission', () => {
  render(<WorkflowRowActions {...props()} canPublish={false} />);
  expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
});

it('lets staff review deletion on a published workflow with Delete permission', () => {
  const actions = props();
  render(<WorkflowRowActions {...actions} workflow={{ ...workflow, status: 1 }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete Regular admission' }));
  expect(actions.onDelete).toHaveBeenCalledOnce();
});

it('opens both read-only views from the overflow menu without navigating the row', () => {
  const actions = { ...props(), canView: true, onPreview: vi.fn(), onViewUsage: vi.fn() };
  const rowClick = vi.fn();
  render(
    <div role="button" tabIndex={0} onClick={rowClick} onKeyDown={vi.fn()}>
      <WorkflowRowActions {...actions} />
    </div>
  );
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Journey Preview' }));
  expect(actions.onPreview).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'View Usage' }));
  expect(actions.onViewUsage).toHaveBeenCalledOnce();
  expect(rowClick).not.toHaveBeenCalled();
});
