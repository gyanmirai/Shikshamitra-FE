import { useRef, useState, useEffect, useLayoutEffect } from 'react';

import type { ToastTimer } from './toast-lifecycle';

export function useToastTimeout(
  timerState: ToastTimer,
  durationMs: number | undefined,
  paused: boolean,
  onDismiss: () => void
) {
  const card = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  const [visible, setVisible] = useState(true);

  useLayoutEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useLayoutEffect(() => {
    const item = card.current?.closest<HTMLElement>('[data-sonner-toast]');
    if (!item) return undefined;
    const read = () => {
      const showing = item.getAttribute('data-visible') !== 'false';
      item.inert = !showing;
      setVisible(showing);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(item, { attributes: true, attributeFilter: ['data-visible'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (timerState.duration !== durationMs) {
      timerState.duration = durationMs;
      timerState.remaining = durationMs ?? Infinity;
    }
  }, [durationMs, timerState]);

  useEffect(() => {
    if (!visible || paused || durationMs === undefined || !Number.isFinite(durationMs)) {
      return undefined;
    }
    const started = performance.now();
    const timer = setTimeout(() => dismiss.current(), timerState.remaining);
    return () => {
      clearTimeout(timer);
      timerState.remaining = Math.max(0, timerState.remaining - (performance.now() - started));
    };
  }, [durationMs, paused, visible, timerState]);

  return card;
}
