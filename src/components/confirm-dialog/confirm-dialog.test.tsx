import { it, vi, expect, describe } from 'vitest';
import { Button, TextField } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { ConfirmDialog } from './confirm-dialog';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

describe('confirmation dismissal', () => {
  it('keeps only the header close when a dialog has both close controls', () => {
    const close = vi.fn();
    const props = {
      open: true,
      title: 'Action blocked',
      cancelText: 'Close',
      action: null,
      onClose: close,
    };
    const { rerender } = renderWithProviders(<ConfirmDialog {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    rerender(<ConfirmDialog {...props} showCloseButton />);
    const dialog = screen.getByRole('dialog', { name: 'Action blocked' });
    expect(dialog.querySelector('.MuiDialogActions-root')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('offers an optional header close action without changing legacy dialogs', () => {
    const close = vi.fn();
    const { rerender } = renderWithProviders(
      <ConfirmDialog
        open
        title="Activate Offering?"
        onClose={close}
        action={<Button>Activate</Button>}
      />
    );
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    rerender(
      <ConfirmDialog
        open
        showCloseButton
        title="Activate Offering?"
        onClose={close}
        action={<Button>Activate</Button>}
      />
    );
    const dialog = screen.getByRole('dialog', { name: 'Activate Offering?' });
    expect(dialog).toBeVisible();
    const titleId = dialog.getAttribute('aria-labelledby');
    expect(document.querySelectorAll(`[id="${titleId}"]`)).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Activate Offering?' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledOnce();
  });

  it('locks the optional header close action during a blocking command', () => {
    const close = vi.fn();
    renderWithProviders(
      <ConfirmDialog
        open
        showCloseButton
        bodyBusy
        title="Activate Offering?"
        onClose={close}
        action={<Button>Activate</Button>}
      />
    );
    const headerClose = screen.getByRole('button', { name: 'Close' });
    expect(headerClose).toBeDisabled();
    fireEvent.click(headerClose);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
  });

  it('ignores the backdrop and routes Escape through safe cancellation', () => {
    const close = vi.fn();
    renderWithProviders(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <ConfirmDialog
          open
          title="Archive category"
          onClose={close}
          content={<TextField label="Archive reason" defaultValue="Replaced this year" />}
          action={<Button>Archive</Button>}
        />
      </ThemeProvider>
    );
    const dialog = screen.getByRole('dialog', { name: 'Archive category' });
    const backdrop = dialog.closest('.MuiDialog-root')!.querySelector('.MuiDialog-backdrop')!;
    expect(window.getComputedStyle(backdrop).backdropFilter).toBe('blur(4px)');
    expect(window.getComputedStyle(dialog).backdropFilter).not.toBe('blur(4px)');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(dialog.parentElement!);
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
    expect(screen.getByRole('textbox')).toHaveValue('Replaced this year');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('locks cancellation and input during the action', () => {
    const close = vi.fn();
    renderWithProviders(
      <ConfirmDialog
        open
        title="Archive category"
        onClose={close}
        content={<TextField label="Archive reason" />}
        action={<Button loading>Archiving</Button>}
      />
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('textbox')).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
  });

  it('shows an accessible body loader with a locked footer when explicitly requested', () => {
    const close = vi.fn();
    renderWithProviders(
      <ConfirmDialog
        open
        title="Activate offerings"
        onClose={close}
        bodyBusy
        busyLabel="Activating 1 of 2 offerings…"
        content={<TextField label="Activation reason" defaultValue="Ready" />}
        action={<Button>Activate</Button>}
      />
    );
    const dialog = screen.getByRole('dialog', { name: 'Activate offerings' });
    const status = within(dialog).getByRole('status', { name: 'Activating 1 of 2 offerings…' });
    expect(status.closest('[inert]')).toBeNull();
    expect(screen.getByRole('textbox', { hidden: true })).toBeDisabled();
    expect(screen.getByRole('textbox', { hidden: true })).toHaveValue('Ready');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    const activate = screen.getByRole('button', { name: 'Activate' });
    expect(activate).toBeDisabled();
    expect(within(activate).queryByRole('progressbar')).not.toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
  });
});
