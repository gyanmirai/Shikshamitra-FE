import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AccountDialogs, type AccountDialog } from './account-dialogs';

const loaded = vi.hoisted(() => ({ profile: vi.fn(), password: vi.fn() }));
vi.mock('src/screens/hr/profile', () => {
  loaded.profile();
  return { default: () => <div>Staff profile content</div> };
});
vi.mock('./change-password-dialog', () => {
  loaded.password();
  return {
    ChangePasswordDialog: ({ onClose }: { onClose: () => void }) => (
      <button type="button" onClick={onClose}>
        Close password form
      </button>
    ),
  };
});

it('loads each account dialog only on demand and forwards close to the account menu', async () => {
  const theme = createTheme(defaultSettings);
  const close = vi.fn();
  const view = (active: AccountDialog) => (
    <ThemeProvider theme={theme}>
      <AccountDialogs active={active} onClose={close} />
    </ThemeProvider>
  );
  const { rerender } = renderWithProviders(view(null));
  expect(loaded.profile).not.toHaveBeenCalled();
  expect(loaded.password).not.toHaveBeenCalled();

  rerender(view('password'));
  fireEvent.click(await screen.findByRole('button', { name: 'Close password form' }));
  expect(close).toHaveBeenCalledOnce();
  expect(loaded.profile).not.toHaveBeenCalled();

  rerender(view('profile'));
  expect(await screen.findByText('Staff profile content')).toBeVisible();
  expect(screen.queryByText('Close password form')).not.toBeInTheDocument();
});
