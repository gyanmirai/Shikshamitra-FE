import { it, vi, expect, beforeEach } from 'vitest';
import { act, render, screen, within, fireEvent } from '@testing-library/react';

import { shikshaMitraToast } from './index';
import { defaultToastPreferences } from './toast-preferences';
import { NotificationDialogHost } from './notification-dialog';
import { setActiveToastPreferences } from './toast-preferences-store';

const { toast } = vi.hoisted(() => ({ toast: { custom: vi.fn(), dismiss: vi.fn() } }));

vi.mock('sonner', () => ({ toast }));

beforeEach(() => {
  shikshaMitraToast.dismiss();
  setActiveToastPreferences(defaultToastPreferences);
  toast.custom.mockReset().mockReturnValue('toast-id');
});

it('applies separate severity settings through the shared feedback entry points', () => {
  setActiveToastPreferences({
    ...defaultToastPreferences,
    error: { presentation: 'dialog', dialogButtonMode: 'ok-only' },
    success: { toastPosition: 'top-end', toastButtonMode: 'cancel-only' },
  });

  render(<NotificationDialogHost />);
  act(() => shikshaMitraToast.error({ message: 'Student could not be updated.' }));
  expect(toast.custom).not.toHaveBeenCalled();
  const dialog = screen.getByRole('dialog', { name: 'Error' });
  expect(within(dialog).getByText('Student could not be updated.')).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));

  shikshaMitraToast.success({ message: 'Report exported.' });
  const [renderToast, options] = toast.custom.mock.calls[0];
  expect(options.position).toBe('top-right');
  render(renderToast('toast-id'));
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'OK' })).not.toBeInTheDocument();
});

it('dismisses an informational Finance success toast without OK or Cancel', () => {
  const originalUrl = window.location.href;
  window.history.replaceState(null, '', '/finance/fee-structure');
  try {
    setActiveToastPreferences({
      ...defaultToastPreferences,
      success: { presentation: 'dialog', dialogButtonMode: 'ok-and-cancel' },
    });
    shikshaMitraToast.success({ message: 'Fee structure published.' });
    expect(toast.custom).toHaveBeenCalledOnce();
    const [renderToast] = toast.custom.mock.calls[0];
    render(renderToast('toast-id'));
    expect(screen.getByText('Fee structure published.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^(OK|Cancel)$/ })).not.toBeInTheDocument();
  } finally {
    window.history.replaceState(null, '', originalUrl);
  }
});

it.each(['error', 'success', 'warning', 'info'] as const)(
  'keeps %s toast width and height content-sized and constrained to the corner container',
  (severity) => {
    shikshaMitraToast[severity]({ message: 'Board Outside Academic Year.' });

    const [renderToast, options] = toast.custom.mock.calls[0];
    render(renderToast('toast-id'));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Board Outside Academic Year.');
    expect(alert).toHaveStyle({
      width: 'fit-content',
      maxWidth: '100%',
      minHeight: '52px',
      boxSizing: 'border-box',
    });
    expect(alert.querySelector('.MuiAlert-message')).toHaveStyle({
      flex: '0 1 auto',
      width: 'auto',
      minWidth: '0',
      maxWidth: '100%',
    });
    expect(options).toEqual(
      expect.objectContaining({
        style: expect.objectContaining({
          width: 'fit-content',
          maxWidth: 'min(420px, calc(100vw - 32px))',
          minHeight: 52,
          height: 'auto',
        }),
      })
    );
  }
);

it.each(['error', 'success', 'warning'] as const)(
  'renders compact %s toasts with a dismiss icon and no acknowledgement buttons',
  (severity) => {
    setActiveToastPreferences({
      ...defaultToastPreferences,
      [severity]: { presentation: 'dialog' },
    });
    shikshaMitraToast[severity]({ message: 'Admission cycle update', compact: true });
    const [renderToast] = toast.custom.mock.calls[0];
    render(renderToast('toast-id'));

    expect(screen.getByRole('alert')).toHaveStyle({ flexWrap: 'nowrap' });
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /^(OK|Cancel)$/ })).not.toBeInTheDocument();
  }
);
