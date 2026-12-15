'use client';

import type React from 'react';
import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { useRouter, usePathname } from 'next/navigation';
import { preserveNotificationLaunch } from 'src/hooks/notifications/notification-launch';
import { isWrongWorkspace, workspaceLanding } from 'src/redux/host-tenants/workspace-landing';
import {
  isStudentDashboardPath,
  StudentDashboardSkeleton,
} from 'src/screens/student/dashboard/components/student-dashboard-skeleton';

import { SplashScreen } from '../loading-screen';
import SessionInitializationError from './session-initialization-error';

/**
 * AuthRouteLayout Component
 * Handles authentication and routing logic for protected routes
 * Redirects users based on authentication state and initial setup status
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.children - Child components to render when authenticated
 */
const AuthRouteLayout = ({ children }: { children: React.ReactNode }) => {
  // Get authentication state from Redux store

  const {
    loading,
    isAuthenticated,
    permissionsInitialized,
    permissions,
    sessionContext,
    user,
    initializationError,
  } = useSelector((state: RootState) => state.auth);

  const session: any = useSession();
  const { data: sessionData, status } = session;

  // Initialize Next.js router for navigation
  const router = useRouter();
  const pathname = usePathname();
  const verifiedIdentity =
    status === 'authenticated' &&
    isAuthenticated &&
    permissionsInitialized &&
    Boolean(sessionContext) &&
    user?.sub === sessionData?.profile?.sub &&
    user?.tenantid === sessionData?.profile?.tenantid &&
    Boolean(sessionData?.accessToken) &&
    !sessionData?.error;
  const wrongWorkspace = sessionContext
    ? isWrongWorkspace(sessionContext, pathname, permissions)
    : false;

  useEffect(() => {
    if (verifiedIdentity && wrongWorkspace && sessionContext) {
      const landing = workspaceLanding(sessionContext, permissions);
      const notificationLanding =
        pathname === '/dashboard' &&
        sessionContext.accountMode === 'tenant' &&
        sessionContext.setupCompleted === true;
      router.replace(
        notificationLanding ? preserveNotificationLaunch(landing, window.location.search) : landing
      );
    }
  }, [verifiedIdentity, wrongWorkspace, router, sessionContext, permissions, pathname]);

  useEffect(() => {
    const hasUsableSession =
      sessionData?.profile?.sub && sessionData?.accessToken && !sessionData?.error;

    if (status !== 'loading' && !hasUsableSession) {
      router.push(
        pathname === '/dashboard'
          ? preserveNotificationLaunch('/login', window.location.search)
          : '/login'
      );
    }
  }, [status, sessionData, router, pathname]);

  const hasUsableSession =
    status === 'authenticated' &&
    sessionData?.profile?.sub &&
    sessionData?.accessToken &&
    !sessionData?.error;

  if (hasUsableSession && initializationError && !loading) {
    return <SessionInitializationError message={initializationError} />;
  }

  if (
    status === 'loading' ||
    (hasUsableSession &&
      (loading ||
        !permissionsInitialized ||
        user?.sub !== sessionData?.profile?.sub ||
        user?.tenantid !== sessionData?.profile?.tenantid ||
        wrongWorkspace))
  ) {
    return isStudentDashboardPath(pathname) ? <StudentDashboardSkeleton /> : <SplashScreen />;
  }

  if (hasUsableSession && verifiedIdentity) {
    return children;
  }

  return null;
};

export default AuthRouteLayout;
