'use client';

import { useState, useEffect } from 'react';
import { isHrWorkspace } from 'src/constants/hr-workspace';
import { markInitialSession } from 'src/redux/session-cache';
import { getSession, SessionProvider } from 'next-auth/react';
import { isPublicRegistration } from 'src/constants/public-admissions';
import { usePathname, useSelectedLayoutSegments } from 'next/navigation';
import { useActiveSessionInterval } from 'src/redux/auth/session-activity';

import { takeHrSession, discardHrSession, openSessionChannel } from './initial-hr-session';

type InitialSession = Awaited<ReturnType<typeof getSession>> | 'pending' | 'blocked' | undefined;

function WorkspaceSession({
  children,
  directWorkspace,
}: {
  children: React.ReactNode;
  directWorkspace?: 'HR' | 'Academic';
}) {
  const isPublicRoute = useSelectedLayoutSegments().includes('(public-route)');
  const refetchInterval = useActiveSessionInterval(isPublicRoute);
  const [initial, setInitial] = useState<InitialSession>(() => (directWorkspace ? 'pending' : undefined));
  const accessLabel = `Checking ${directWorkspace ?? 'workspace'} access`;
  const pending = initial === 'pending';

  useEffect(() => {
    if (!pending) return undefined;
    let current = true;
    // Auth.js normally broadcasts the initial lookup back to its own provider.
    // While it mounts, any other tab's session change requires a fresh provider read.
    const early = directWorkspace === 'HR' ? takeHrSession() : undefined;
    const channel = early?.channel ?? openSessionChannel();
    if (channel === undefined) {
      setInitial('blocked');
      return undefined;
    }
    const fallback = () => {
      if (!current) return;
      current = false;
      setInitial(undefined);
    };
    if (channel) channel.onmessage = fallback;
    const lookup = early?.response ?? getSession({ broadcast: false });
    lookup.then((session) => {
      if (!current) return;
      if (session && typeof session === 'object') {
        markInitialSession(session);
        setInitial(session);
      } else {
        setInitial(null);
      }
    }, fallback);
    return () => {
      current = false;
      channel?.close();
    };
  }, [pending]);

  useEffect(() => {
    // SessionProvider now owns this value and all future sign-in / logout transitions.
    if (!pending && initial !== 'blocked' && initial !== undefined) setInitial(undefined);
  }, [initial, pending]);

  if (initial === 'blocked') {
    return (
      <div role="alert" style={{ padding: '32px 24px' }}>
        Your browser blocked session verification. Allow site data for this site and reload.
      </div>
    );
  }

  // This boundary mounts before the theme and its server-side style cache.
  if (initial === 'pending') {
    return (
      <div role="status" aria-busy="true" style={{ padding: '32px 24px', fontWeight: 600 }}>
        {accessLabel}
        <progress
          aria-label={accessLabel}
          style={{ display: 'block', width: '100%', height: 4, marginTop: 12 }}
        />
      </div>
    );
  }
  return (
    <SessionProvider
      session={initial}
      refetchOnWindowFocus={!isPublicRoute}
      refetchInterval={refetchInterval}
      refetchWhenOffline={false}
    >
      {children}
    </SessionProvider>
  );
}

const NextAuthSessionProvider = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  useEffect(() => {
    if (!isHrWorkspace(pathname)) discardHrSession();
  }, [pathname]);
  if (isPublicRegistration(pathname)) return <>{children}</>;
  const directWorkspace = isHrWorkspace(pathname) ? 'HR' : (
    pathname === '/academic' || pathname.startsWith('/academic/') ? 'Academic' : undefined
  );
  return <WorkspaceSession directWorkspace={directWorkspace}>{children}</WorkspaceSession>;
};

export default NextAuthSessionProvider;
