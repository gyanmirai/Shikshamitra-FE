import type { ComponentProps } from 'react';

import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import StudentSetupAssignmentToolbar from './student-setup-assignment-toolbar';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));

const props = (): ComponentProps<typeof StudentSetupAssignmentToolbar> => ({
  view: 'gr-number',
  title: 'GR Number',
  showAssignmentActions: true,
  busy: false,
  automaticCount: 2,
  manualCount: 2,
  manualEditing: false,
  changedCount: 0,
  onAuto: vi.fn(),
  onManual: vi.fn(),
  onSave: vi.fn(),
  onCancel: vi.fn(),
});
const show = (input = props()) =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentSetupAssignmentToolbar {...input} />
    </ThemeProvider>
  );

it.each(['gr-number', 'roll-number', 'division'] as const)(
  'keeps %s controls free of selection counts and reason inputs',
  (view) => {
    show({ ...props(), view, manualEditing: true, changedCount: 2 });
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.queryByText(/\d+ selected/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  }
);

it('keeps the Auto label and compact size while its direct request is loading', () => {
  show({ ...props(), view: 'roll-number', busy: true, automaticLoading: true });
  const automatic = screen.getByRole('button', { name: 'Auto' });
  expect(automatic).toBeDisabled();
  expect(automatic).toHaveClass('MuiButton-loading', 'MuiButton-sizeSmall');
  expect(screen.getByRole('button', { name: 'Manual' })).toBeDisabled();
});

it('replaces Auto and Manual with Save and Cancel during inline editing', () => {
  const input = { ...props(), manualEditing: true, changedCount: 2 };
  show(input);
  expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Manual' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(input.onSave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel Editing' }));
  expect(input.onCancel).toHaveBeenCalledOnce();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('disables assignment actions during initial loading', () => {
  show({ ...props(), unavailable: true });
  expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Manual' })).toBeDisabled();
});

it('shows only actions when no students are selected for Auto', () => {
  show({ ...props(), automaticCount: 0 });
  expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Manual' })).toBeEnabled();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Select students to assign numbers automatically/)
  ).not.toBeInTheDocument();
});

it.each(['gr-number', 'roll-number'] as const)(
  'explains why %s Auto is disabled on hover and keyboard focus',
  async (view) => {
    const user = userEvent.setup();
    const reason = 'Select students without an assigned number.';
    show({ ...props(), view, automaticCount: 0, automaticDisabledReason: reason });

    expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
    expect(screen.queryByText(reason)).not.toBeInTheDocument();
    const trigger = screen.getByLabelText('Auto availability');
    await user.hover(trigger);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(reason);
    await user.unhover(trigger);
    await user.tab();
    await user.tab();
    expect(trigger).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(reason);
  }
);

it.each(['gr-number', 'roll-number'] as const)(
  'uses the shared compact button size for every %s toolbar action',
  (view) => {
    show({ ...props(), view });
    ['Auto', 'Manual'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toHaveClass('MuiButton-sizeSmall');
    });
  }
);

it('locks editing actions while saving', () => {
  show({ ...props(), manualEditing: true, busy: true, changedCount: 2 });
  ['Save', 'Cancel Editing'].forEach((name) => {
    expect(screen.getByRole('button', { name })).toBeDisabled();
  });
});

it('shows Save and Cancel after automatic assignment is staged', () => {
  const input = { ...props(), autoPending: true };
  show(input);
  expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(input.onSave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(input.onCancel).toHaveBeenCalledOnce();
});

it('offers bulk assignment and keeps Division Save disabled until an inline edit', () => {
  const input = { ...props(), view: 'division' as const, title: 'Division' };
  show(input);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  expect(input.onAuto).toHaveBeenCalledOnce();
});
