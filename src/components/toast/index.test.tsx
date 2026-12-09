import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { shikshaMitraToast } from './index';

const { toast } = vi.hoisted(() => ({ toast: { custom: vi.fn(), dismiss: vi.fn() } }));

vi.mock('sonner', () => ({ toast }));

beforeEach(() => {
  shikshaMitraToast.dismiss();
  toast.custom.mockReset().mockReturnValue('toast-id');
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
    shikshaMitraToast[severity]({ message: 'Admission cycle update', compact: true });
    const [renderToast] = toast.custom.mock.calls[0];
    render(renderToast('toast-id'));

    expect(screen.getByRole('alert')).toHaveStyle({ flexWrap: 'nowrap' });
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /^(OK|Cancel)$/ })).not.toBeInTheDocument();
  }
);
