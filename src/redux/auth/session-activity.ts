import { useState, useEffect } from 'react';

export const ACCESS_REFRESH_SECONDS = 300;
const IDLE_MS = (ACCESS_REFRESH_SECONDS + 60) * 1000;

export function useActiveSessionInterval(isPublicRoute: boolean) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (isPublicRoute) {
      setActive(false);
      return undefined;
    }

    let timer: number | undefined;
    const pause = () => {
      window.clearTimeout(timer);
      setActive(false);
    };
    const recordActivity = () => {
      if (document.visibilityState !== 'visible') return;
      setActive(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(pause, IDLE_MS);
    };
    const events = ['pointerdown', 'keydown', 'wheel'];
    events.forEach((name) => document.addEventListener(name, recordActivity, { passive: true }));
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => document.removeEventListener(name, recordActivity));
      document.removeEventListener('visibilitychange', pause);
    };
  }, [isPublicRoute]);

  return active && !isPublicRoute ? ACCESS_REFRESH_SECONDS : 0;
}
