import type { AppDispatch } from 'src/redux/store';

import { api } from 'src/redux/service';
import { useDispatch } from 'react-redux';
import { useRef, useState, useEffect, startTransition } from 'react';
import { useAppraisalDeadlinesQuery, usePersonalNotificationUnreadCountQuery } from 'src/redux/communication/notification-badge-api';

// Keep the button live immediately. Wait for the page's first wave of data
// before starting passive subscriptions. Opening the drawer bypasses this wait.
function useBadgeReady(open: boolean) {
  const dispatch = useDispatch<AppDispatch>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return undefined;
    if (open) {
      setReady(true);
      return undefined;
    }
    let stopped = false;
    let idle: number | undefined;
    let timer: number | undefined;
    function check() {
      if (stopped || document.hidden) return;
      const pending = [
        ...dispatch(api.util.getRunningQueriesThunk()),
        ...dispatch(api.util.getRunningMutationsThunk()),
      ];
      if (pending.length) {
        Promise.allSettled(pending).then(schedule);
        return;
      }
      startTransition(() => setReady(true));
    }
    function schedule() {
      if (stopped || document.hidden || document.readyState !== 'complete') return;
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(check, { timeout: 1500 });
      else timer = window.setTimeout(check, 100);
    }
    document.addEventListener('visibilitychange', schedule);
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      stopped = true;
      if (idle !== undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('load', schedule);
    };
  }, [dispatch, open, ready]);
  return ready || open;
}

export function useNotificationBadge(owner: string, canReadAppraisals: boolean, open: boolean) {
  const ready = useBadgeReady(open);
  const unread = usePersonalNotificationUnreadCountQuery(owner, {
    skip: !ready,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: 15,
    pollingInterval: 60000,
    skipPollingIfUnfocused: true,
  });
  const deadlines = useAppraisalDeadlinesQuery(owner, {
    skip: !ready || !canReadAppraisals,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: 30,
    pollingInterval: 300000,
    skipPollingIfUnfocused: true,
  });
  const wasOpen = useRef(false);
  useEffect(() => {
    // A timed-out or interrupted poll must not force an open drawer to wait for
    // the next polling interval. Never loop on an error while the drawer is open.
    if (open && !wasOpen.current) {
      if (unread.isError) unread.refetch();
      if (canReadAppraisals && deadlines.isError) deadlines.refetch();
    }
    wasOpen.current = open;
  }, [open, unread, deadlines, canReadAppraisals]);
  const reminders = canReadAppraisals && !deadlines.isError ? deadlines.currentData ?? [] : [];
  const due = reminders.reduce((sum, item) => sum + item.overdue + item.dueSoon, 0);
  const count = unread.currentData?.unreadCount;
  const unreadCount = !unread.isError && count !== undefined && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
  return { reminders, due, unreadCount };
}
