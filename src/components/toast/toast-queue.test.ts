import { it, vi, expect } from 'vitest';

import { createToastQueue } from './toast-queue';

it('shows waiting toasts in order and coalesces duplicate keys', () => {
  const queue = createToastQueue(1);
  const show = vi.fn();
  queue.add({ id: 'first', show: () => show('first') });
  queue.add({ id: 'second', show: () => show('second') });
  queue.add({ id: 'second', show: () => show('duplicate') });
  queue.add({ id: 'third', show: () => show('third') });

  expect(show.mock.calls).toEqual([['first']]);
  queue.release('first');
  expect(show.mock.calls).toEqual([['first'], ['second']]);
  queue.release('second');
  expect(show.mock.calls).toEqual([['first'], ['second'], ['third']]);
});

it('clears a previous route action from both visible and waiting entries', () => {
  const queue = createToastQueue(1);
  const hide = vi.fn();
  const show = vi.fn();
  queue.add({ id: 'first', actionPath: '/collections', show: () => show('first') });
  queue.add({ id: 'second', actionPath: '/collections', show: () => show('second') });
  queue.add({ id: 'third', show: () => show('third') });

  queue.removeActionsFromPreviousRoutes('/receipts', hide);

  expect(hide.mock.calls).toEqual([['first']]);
  expect(show.mock.calls).toEqual([['first'], ['third']]);
});

it('drops the oldest waiting routine toast when the queue is full', () => {
  const queue = createToastQueue(1, 2);
  const show = vi.fn();
  queue.add({ id: 'visible', show: () => show('visible') });
  queue.add({ id: 'old-routine', show: () => show('old-routine') });
  queue.add({ id: 'action', actionPath: '/collections', show: () => show('action') });
  queue.add({ id: 'new-routine', show: () => show('new-routine') });

  queue.release('visible');
  queue.release('action');
  expect(show.mock.calls).toEqual([['visible'], ['action'], ['new-routine']]);
});
