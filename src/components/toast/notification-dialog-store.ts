import { createToastQueue } from './toast-queue';

import type { ToastPosition, DialogButtonMode, NotificationSeverity } from './toast-preferences';

export type NotificationDialogEntry = {
  id: string;
  title?: string;
  message: React.ReactNode;
  severity: NotificationSeverity;
  buttonMode: DialogButtonMode;
  position: ToastPosition;
};

const queue = createToastQueue(1);
const listeners = new Set<() => void>();
let current: NotificationDialogEntry | null = null;

function publish(entry: NotificationDialogEntry | null) {
  current = entry;
  listeners.forEach((listener) => listener());
}

export const notificationDialogs = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  snapshot: () => current,
  enqueue(entry: NotificationDialogEntry, scope?: string, dedupeKey?: string) {
    return queue.add({
      id: entry.id,
      scope,
      stackKey: 'notification-dialogs',
      dedupeKey,
      show: () => publish(entry),
    });
  },
  dismiss(id?: string | number) {
    if (id === undefined) {
      queue.clear();
      if (current) publish(null);
      return;
    }
    if (current?.id === id) publish(null);
    queue.release(id);
  },
  clearScope(scope: string) {
    queue.clearScope(scope, (id) => {
      if (current?.id === id) publish(null);
    });
  },
};
