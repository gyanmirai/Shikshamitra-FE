'use client';

import type { RootState } from 'src/redux/store';

import React, { useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { AuthenticatorDialog } from 'src/layouts/components/authenticator-dialog';
import { isWrongWorkspace, workspaceLanding } from 'src/redux/host-tenants/workspace-landing';
import { takeSessionRecoveryDestination, navigateAfterSessionRecovery } from 'src/redux/auth/session-recovery';
import { hasSessionDraftForOwner } from 'src/redux/session-draft-recovery';
import { preserveNotificationLaunch } from 'src/hooks/notifications/notification-launch';

import { SplashScreen } from '../loading-screen';
import SessionInitializationError from '../auth-route-layout/session-initialization-error';

const NormalRouteLayout = ({ children }: { children: React.ReactNode }) => {
  const session: any = useSession();
  const { data: sessionData, status } = session;
  const router = useRouter();
  const recovering = useRef(false);
  const {
    sessionContext,
    permissionsInitialized,
    permissions,
    user,
    initializationError,
    enrollmentOwner,
    loading,
  } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (
      status === 'authenticated' &&
      sessionData?.profile?.sub &&
      sessionData?.accessToken &&
      !sessionData?.error &&
      user?.sub === sessionData.profile.sub &&
      user?.tenantid === sessionData.profile.tenantid &&
      permissionsInitialized &&
      sessionContext
    ) {
      const landing = workspaceLanding(sessionContext, permissions);
      if (
        window.location.pathname === '/login' &&
        new URLSearchParams(window.location.search).get('reason') === 'session-expired'
      ) {
        if (recovering.current) return;
        recovering.current = true;
        const destination = takeSessionRecoveryDestination(sessionData.profile);
        const returnPath = destination && !isWrongWorkspace(
          sessionContext,
          new URL(destination, window.location.origin).pathname,
          permissions
        ) ? destination : landing;
        const owner = `${sessionData.profile.tenantid}:${sessionData.profile.sub}`;
        if (destination === returnPath && hasSessionDraftForOwner(owner)) {
          router.replace(returnPath);
        } else {
          navigateAfterSessionRecovery(returnPath);
        }
        return;
      }
      const notificationLanding = window.location.pathname === '/login' &&
        sessionContext.accountMode === 'tenant' && sessionContext.setupCompleted === true;
      router.replace(notificationLanding ? preserveNotificationLaunch(landing, window.location.search) : landing);
    }
  }, [
    status,
    sessionData?.profile,
    sessionData?.accessToken,
    sessionData?.error,
    router,
    permissionsInitialized,
    permissions,
    sessionContext,
    user?.sub,
    user?.tenantid,
  ]);

  if (status === 'loading') {
    return <SplashScreen />;
  }

  if (
    status === 'authenticated' &&
    sessionData?.profile?.sub &&
    sessionData?.accessToken &&
    !sessionData?.error
  ) {
    if (enrollmentOwner && !loading) {
      if (enrollmentOwner !== `${sessionData.profile.tenantid ?? ''}:${sessionData.profile.sub}`) {
        return <SplashScreen />;
      }
      return (
        <AuthenticatorDialog
          requiredForAccess
          onClose={() => {
            clearCachedAuthSession();
            signOut({ callbackUrl: '/login' });
          }}
        />
      );
    }
    if (initializationError && !loading) {
      return <SessionInitializationError message={initializationError} />;
    }
    return <SplashScreen />;
  }

  return children;
};

export default NormalRouteLayout;
