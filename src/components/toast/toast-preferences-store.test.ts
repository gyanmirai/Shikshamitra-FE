import { it, vi, expect } from 'vitest';

import { defaultToastPreferences } from './toast-preferences';
import { createToastPreferencesStore } from './toast-preferences-store';

import type { ToastPreferences } from './toast-preferences';

it('keeps queued changes to different fields of the same severity', async () => {
  let complete!: (preferences: ToastPreferences) => void;
  const save = vi.fn()
    .mockImplementationOnce(() => new Promise<ToastPreferences>((resolve) => { complete = resolve; }))
    .mockResolvedValue(defaultToastPreferences);
  const store = createToastPreferencesStore(save);

  store.update({ error: { presentation: 'dialog' } });
  store.update({ error: { dialogPosition: 'top-end' } });
  store.update({ error: { dialogButtonMode: 'ok-only' } });
  expect(store.snapshot().preferences.error).toMatchObject({
    presentation: 'dialog',
    dialogPosition: 'top-end',
    dialogButtonMode: 'ok-only',
  });

  complete(defaultToastPreferences);
  await vi.waitFor(() => expect(save).toHaveBeenLastCalledWith({
    error: { dialogPosition: 'top-end', dialogButtonMode: 'ok-only' },
  }));
});

it('retains a newer edit while the first save is being confirmed', async () => {
  let complete!: (preferences: ToastPreferences) => void;
  const save = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<ToastPreferences>((resolve) => {
        complete = resolve;
      })
    )
    .mockResolvedValueOnce({ ...defaultToastPreferences, position: 'top-end' });
  const store = createToastPreferencesStore(save);

  store.update({ position: 'top-start' });
  store.update({ position: 'top-end' });
  expect(save).toHaveBeenCalledTimes(1);
  expect(store.snapshot().preferences.position).toBe('top-end');

  complete({ ...defaultToastPreferences, position: 'top-start' });
  await vi.waitFor(() => expect(save).toHaveBeenNthCalledWith(2, { position: 'top-end' }));
  expect(store.snapshot().preferences.position).toBe('top-end');
});

it('rolls back a failed change and saves it when Retry is used', async () => {
  const save = vi
    .fn()
    .mockRejectedValueOnce(new Error('network failure'))
    .mockResolvedValueOnce({ ...defaultToastPreferences, buttonMode: 'cancel-only' });
  const store = createToastPreferencesStore(save);

  store.update({ buttonMode: 'cancel-only' });
  await vi.waitFor(() => expect(store.snapshot().failed).toBe(true));
  expect(store.snapshot().preferences.buttonMode).toBe('ok-and-cancel');

  store.retry();
  await vi.waitFor(() => expect(store.snapshot().saving).toBe(false));
  expect(store.snapshot().preferences.buttonMode).toBe('cancel-only');
});

it('checks whether a timed-out patch actually committed before offering a retry', async () => {
  const saved = { ...defaultToastPreferences, buttonMode: 'cancel-only' as const };
  const save = vi.fn().mockRejectedValueOnce({ status: 'TIMEOUT_ERROR' });
  const reload = vi.fn().mockResolvedValueOnce(saved);
  const store = createToastPreferencesStore(save, reload);

  store.update({ buttonMode: 'cancel-only' });
  await vi.waitFor(() => expect(store.snapshot().saving).toBe(false));
  expect(reload).toHaveBeenCalledOnce();
  expect(store.snapshot().preferences).toEqual(saved);
  expect(store.snapshot().failed).toBe(false);
});
