type ActionState = 'idle' | 'pending' | 'failed';

export type ToastTimer = { duration?: number; remaining: number };

export function createToastLifecycle() {
  const timer: ToastTimer = { remaining: Infinity };
  let action: ActionState = 'idle';
  const listeners = new Set<() => void>();

  function setAction(next: ActionState) {
    action = next;
    listeners.forEach((listener) => listener());
  }

  return {
    timer,
    action: () => action,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async run(onOk: () => void | Promise<void>, onDismiss: () => void) {
      if (action === 'pending') return;
      setAction('pending');
      try {
        await onOk();
      } catch {
        setAction('failed');
        return;
      }
      onDismiss();
    },
  };
}
