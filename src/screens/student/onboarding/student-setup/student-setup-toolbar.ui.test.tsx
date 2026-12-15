import type { ComponentProps } from 'react';

import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import StudentSetupAssignmentToolbar from './student-setup-assignment-toolbar';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

const theme = createTheme(defaultSettings);
const props = (): ComponentProps<typeof StudentSetupAssignmentToolbar> => ({
  view: 'gr-number',
  title: 'GR Number',
  showAssignmentActions: true,
  busy: false,
  automaticCount: 2,
  manualCount: 3,
  manualEditing: false,
  changedCount: 0,
  onAuto: vi.fn(),
  onManual: vi.fn(),
  onSave: vi.fn(),
  onCancel: vi.fn(),
});

const toolbarElement = (input: ComponentProps<typeof StudentSetupAssignmentToolbar>) => (
  <ThemeProvider theme={theme}>
    <StudentSetupAssignmentToolbar {...input} />
  </ThemeProvider>
);

describe('Student Setup assignment toolbar', () => {
  it('blocks writes when unavailable while keeping Cancel editing enabled', () => {
    const input = { ...props(), unavailable: true };
    const { rerender } = render(toolbarElement(input));
    expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Manual' })).toBeDisabled();
    rerender(toolbarElement({ ...input, manualEditing: true, changedCount: 1 }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel Editing' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Editing' }));
    expect(input.onCancel).toHaveBeenCalledOnce();
    expect(input.onSave).not.toHaveBeenCalled();
  });

  it.each(['division', 'gr-number', 'roll-number'] as const)(
    'omits the removed scope toggle for %s',
    async (view) => {
      const input = { ...props(), view };
      render(toolbarElement(input));
      expect(screen.queryByRole('combobox', { name: 'Students' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'All Students' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Remaining Students' })).not.toBeInTheDocument();
    }
  );

  it('keeps assignment and lock controls in the same scrollable region', () => {
    render(toolbarElement({ ...props(), locks: <button type="button">Lock</button> }));
    const region = screen.getByRole('region', { name: 'GR Number controls' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).not.toHaveTextContent('pending');
    ['Auto', 'Manual', 'Lock'].forEach((name) => {
      expect(region).toContainElement(screen.getByRole('button', { name }));
    });
  });

  it('offers Auto and Manual and disables each when no students are eligible', () => {
    const input = props();
    const { rerender } = render(toolbarElement(input));
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manual' }));
    expect(input.onAuto).toHaveBeenCalledOnce();
    expect(input.onManual).toHaveBeenCalledOnce();
    rerender(toolbarElement({ ...input, automaticCount: 0, manualCount: 0 }));
    expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Manual' })).toBeDisabled();
  });

  it('replaces Auto and Manual with save and cancel for inline editing', () => {
    const input = { ...props(), manualEditing: true, changedCount: 1 };
    const { rerender } = render(toolbarElement(input));
    expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manual' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Editing' }));
    expect(input.onSave).toHaveBeenCalledOnce();
    expect(input.onCancel).toHaveBeenCalledOnce();
    rerender(toolbarElement({ ...input, changedCount: 0 }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('disables actions while an assignment is saving', () => {
    const input = { ...props(), busy: true };
    const { rerender } = render(toolbarElement(input));
    expect(screen.getByRole('button', { name: 'Auto' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Manual' })).toBeDisabled();
    rerender(toolbarElement({ ...input, manualEditing: true, changedCount: 1 }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel Editing' })).toBeDisabled();
  });
});
