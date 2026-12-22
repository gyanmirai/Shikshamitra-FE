import { useRef, useCallback, useLayoutEffect } from 'react';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';

// An already submitted invite can finish after this screen or signed-in session changes.
// Invalidate continuations on navigation, including a return to the same application.
export function useInvitationGuard(owner?: string, applicationId?: string) {
  const generation = useRef(0);
  useLayoutEffect(
    () => () => {
      generation.current += 1;
    },
    [owner, applicationId]
  );

  return useCallback(() => {
    const revision = getAuthSessionCacheRevision();
    const started = generation.current;
    return () =>
      !!owner && generation.current === started && isAuthSessionOwnerCurrent(revision, owner);
  }, [owner]);
}
