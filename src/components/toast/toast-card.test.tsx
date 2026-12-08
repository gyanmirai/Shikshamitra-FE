import { it, vi, expect, describe } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

import { ToastCard } from './toast-card';
import { createToastLifecycle } from './toast-lifecycle';

describe('ToastCard', () => {
  const action = (onOk = vi.fn()) => ({ prompt: 'Open it now?', onOk });

  it('preserves an in-progress OK action when the host moves the toast', async () => {
    let complete!: () => void;
    const onOk = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          complete = resolve;
        })
    );
    const dismiss = vi.fn();
    const lifecycle = createToastLifecycle();
    const notification = (
      <ToastCard
        message="Receipt ready"
        buttonMode="ok-and-cancel"
        onDismiss={dismiss}
        action={action(onOk)}
        lifecycle={lifecycle}
      />
    );
    const mounted = render(notification);
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    mounted.unmount();

    render(notification);

    expect(screen.getByRole('button', { name: 'Working…' })).toBeDisabled();
    expect(onOk).toHaveBeenCalledOnce();
    complete();
    await vi.waitFor(() => expect(dismiss).toHaveBeenCalledOnce());
  });

  it('lets an existing caller own the dismiss behavior when it supplies a close handler', () => {
    const onClose = vi.fn();
    const dismiss = vi.fn();
    render(
      <ToastCard
        message="Details"
        buttonMode="cancel-only"
        onDismiss={dismiss}
        alertProps={{ onClose }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('hides the prompt and skips the action when OK is hidden', () => {
    const dismiss = vi.fn();
    const optional = action();
    render(
      <ToastCard
        message="Receipt ready"
        buttonMode="cancel-only"
        onDismiss={dismiss}
        action={optional}
      />
    );

    expect(screen.getByText('Receipt ready')).toBeVisible();
    expect(screen.queryByText('Open it now?')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(dismiss).toHaveBeenCalledOnce();
    expect(optional.onOk).not.toHaveBeenCalled();
  });

  it('runs OK once while pending, then allows a retry on failure', async () => {
    const dismiss = vi.fn();
    let reject!: (error: Error) => void;
    const onOk = vi
      .fn()
      .mockReturnValueOnce(
        new Promise<void>((_, fail) => {
          reject = fail;
        })
      )
      .mockResolvedValueOnce(undefined);
    render(
      <ToastCard
        message="Receipt ready"
        buttonMode="ok-and-cancel"
        onDismiss={dismiss}
        action={action(onOk)}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.getByRole('button', { name: 'Working…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(onOk).toHaveBeenCalledOnce();
    reject(new Error('internal failure'));
    expect(await screen.findByText('The action could not be completed. Try again.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await vi.waitFor(() => expect(dismiss).toHaveBeenCalledOnce());
    expect(onOk).toHaveBeenCalledTimes(2);
  });

  it('pauses the timer during keyboard focus and resumes with the remaining time', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    try {
      const dismiss = vi.fn();
      render(
        <ToastCard message="Saved" buttonMode="ok-only" onDismiss={dismiss} durationMs={5000} />
      );
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      const ok = screen.getByRole('button', { name: 'OK' });
      fireEvent.focus(ok);
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(dismiss).not.toHaveBeenCalled();
      fireEvent.blur(ok);
      act(() => {
        vi.advanceTimersByTime(2999);
      });
      expect(dismiss).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(dismiss).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
