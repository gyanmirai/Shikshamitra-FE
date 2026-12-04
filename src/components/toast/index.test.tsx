import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

const { toast } = vi.hoisted(() => ({ toast: { custom: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { custom: toast.custom } }));

import { shikshaMitraToast } from './index';

beforeEach(() => {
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
