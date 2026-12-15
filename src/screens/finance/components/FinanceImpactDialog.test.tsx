import { vi, it, expect } from 'vitest';
import { Button } from '@mui/material';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';

import { FinanceImpactDialog } from './FinanceImpactDialog';

it('dismisses a blocked action from the header without showing a footer', async () => {
  const close = vi.fn();
  renderWithProviders(
    <FinanceImpactDialog
      open
      title="Concession Policy Archive Blocked"
      maxWidth="xs"
      content="Set another active policy as the default first."
      action={null}
      cancelText="Close"
      onClose={close}
    />
  );

  expect(screen.getByText('Set another active policy as the default first.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  const dialog = screen.getByRole('dialog', { name: 'Concession Policy Archive Blocked' });
  expect(dialog).toHaveClass('MuiDialog-paperWidthXs');
  expect(dialog.querySelector('.MuiDialogActions-root')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
  expect(close).toHaveBeenCalledOnce();
});

it('keeps Cancel and the confirmation action in ordinary dialogs', async () => {
  const close = vi.fn();
  renderWithProviders(
    <FinanceImpactDialog
      open
      title="Archive Concession Policy?"
      content="This policy will be unavailable for future use."
      action={<Button>Archive</Button>}
      onClose={close}
    />
  );

  expect(screen.getByRole('dialog')).toHaveClass('MuiDialog-paperWidthSm');
  expect(screen.getByRole('button', { name: 'Archive' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(close).toHaveBeenCalledOnce();
});
