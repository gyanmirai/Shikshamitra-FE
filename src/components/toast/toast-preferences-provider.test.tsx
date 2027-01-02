import { it, vi, expect, describe, beforeEach } from 'vitest';
import { useLoginForm } from 'src/screens/login/hooks/use-login-form';
import { act, screen, within, renderHook } from '@testing-library/react';

import { shikshaMitraToast } from './index';
import { defaultToastPreferences } from './toast-preferences';
import { NotificationDialogHost } from './notification-dialog';
import { useToastPreferencesRead } from './use-toast-preferences-read';
import { ToastPreferencesProvider as Provider } from './toast-preferences-provider';
import { getActiveToastPreferences, setActiveToastPreferences } from './toast-preferences-store';

import type { NotificationRules } from './toast-preferences';

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  save: vi.fn(),
  reload: vi.fn(),
  refetch: vi.fn(),
  pathname: vi.fn(),
  selector: vi.fn(),
  preferences: vi.fn(),
  toast: { custom: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('next-auth/react', () => ({ signIn: mocks.signIn }));
vi.mock('next/navigation', () => ({ usePathname: mocks.pathname }));
vi.mock('react-redux', () => ({ useSelector: mocks.selector }));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('src/redux/user/toast-preferences-api', () => ({
  useGetToastPreferencesQuery: mocks.preferences,
  useLazyGetToastPreferencesQuery: () => [mocks.reload],
  useUpdateToastPreferencesMutation: () => [mocks.save],
}));

function ToastPreferencesProvider({ children }: { children: React.ReactNode }) {
  const read = useToastPreferencesRead(mocks.pathname());
  return <Provider read={read}>{children}</Provider>;
}

function loadAccountPreferences(notifications: NotificationRules) {
  mocks.pathname.mockReturnValue('/dashboard');
  mocks.selector.mockReturnValue({ tenantid: 'school', sub: 'account' });
  mocks.preferences.mockReturnValue({
    currentData: { ...defaultToastPreferences, ...notifications },
    refetch: mocks.refetch,
  });

  renderHook(() => undefined, { wrapper: ToastPreferencesProvider }).unmount();
}

function openSignedOutLogin() {
  mocks.pathname.mockReturnValue('/login/');
  mocks.selector.mockReturnValue(null);
  mocks.preferences.mockReturnValue({ refetch: mocks.refetch });
  setActiveToastPreferences(defaultToastPreferences);

  return renderHook(useLoginForm, {
    wrapper: ({ children }) => (
      <ToastPreferencesProvider>
        <NotificationDialogHost />
        {children}
      </ToastPreferencesProvider>
    ),
  });
}

describe('sign-in notification presentation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    shikshaMitraToast.dismiss();
    mocks.signIn.mockResolvedValue({ error: 'CredentialsSignin', code: 'invalid_credentials' });
  });

  it('shows sign-in errors as a dialog after loading and signing out of an account', async () => {
    loadAccountPreferences({
      error: { presentation: 'dialog', dialogPosition: 'top-center', dialogButtonMode: 'ok-only' },
      success: { presentation: 'dialog' },
    });

    const { result } = openSignedOutLogin();
    await act(async () => {
      await result.current.formik.setValues({
        organization: 'School',
        email: 'person',
        password: 'test',
      });
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });

    const dialog = screen.getByRole('dialog', { name: 'Error' });
    expect(within(dialog).getByText('Invalid email, username, or password.')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'OK' })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(getActiveToastPreferences().error?.dialogPosition).toBe('top-center');
    expect(getActiveToastPreferences().success).toBeUndefined();
    expect(mocks.toast.custom).not.toHaveBeenCalled();
  });

  it('uses toast fallback again after a confirmed change back to Toast', () => {
    loadAccountPreferences({ error: { presentation: 'dialog' } });
    loadAccountPreferences({ error: { presentation: 'toast' } });
    openSignedOutLogin();

    act(() => shikshaMitraToast.error({ message: 'Unable to sign in.' }));
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument();
    expect(mocks.toast.custom).toHaveBeenCalledOnce();
  });
});
