'use client';

import { useState, useEffect } from 'react';
import { isHrWorkspace } from 'src/constants/hr-menus';
import { markInitialSession } from 'src/redux/session-cache';
import { getSession, SessionProvider } from 'next-auth/react';
import { publicAdmissionsPaths } from 'src/constants/public-admissions';
import { usePathname, useSelectedLayoutSegments } from 'next/navigation';
import { useActiveSessionInterval } from 'src/redux/auth/session-activity';

type InitialSession = Awaited<ReturnType<typeof getSession>> | 'pending' | undefined;

function WorkspaceSession({
  children,
  directHr,
}: {
  children: React.ReactNode;
  directHr: boolean;
}) {
  const isPublicRoute = useSelectedLayoutSegments().includes('(public-route)');
  const refetchInterval = useActiveSessionInterval(isPublicRoute);
  const [initial, setInitial] = useState<InitialSession>(() => (directHr ? 'pending' : undefined));
  const pending = initial === 'pending';

  useEffect(() => {
    if (!pending) return undefined;
    let current = true;
    // Auth.js normally broadcasts the initial lookup back to its own provider.
    // While it mounts, any other tab's session change requires a fresh provider read.
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('next-auth');
    const fallback = () => {
      if (!current) return;
      current = false;
      setInitial(undefined);
    };
    if (channel) channel.onmessage = fallback;
    getSession({ broadcast: false }).then((session) => {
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
    if (!pending && initial !== undefined) setInitial(undefined);
  }, [initial, pending]);

  // This boundary mounts before the theme and its server-side style cache.
  if (initial === 'pending') {
    return (
      <div role="status" aria-busy="true" style={{ padding: '32px 24px', fontWeight: 600 }}>
        Checking HR access
        <progress
          aria-label="Checking HR access"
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
  if (pathname === publicAdmissionsPaths.registration) return <>{children}</>;
  return <WorkspaceSession directHr={isHrWorkspace(pathname)}>{children}</WorkspaceSession>;
};

export default NextAuthSessionProvider;
