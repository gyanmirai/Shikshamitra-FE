'use client';

import { useRef, useEffect } from 'react';
import { hrPaths } from 'src/constants/hr-menus';
import { signOut, useSession } from 'next-auth/react';
import { useDispatch, useSelector } from 'react-redux';
import { useSelectedLayoutSegments } from 'next/navigation';
import { webPushOwner, setWebPushOwner } from 'src/hooks/notifications/web-push-device';

import { api } from '../service';
import { yearApi } from '../year/yearApi';
import { boardApi } from '../board/boardApi';
import { userScopeApi } from '../userScope/userScopeApi';
import { discardSessionDraftForOtherOwner } from '../session-draft-recovery';
import { openLibraryApi } from '../library/LibraryDataSearch';
import { loadUser, clearUser, getEmployee } from './authSlice';
import { primeTenantSession, clearCachedAuthSession } from '../session-cache';
import { setCurrentYear, setCurrentBoard, setCurrentMedium } from '../globalState/globalSlice';

import type { RootState, AppDispatch } from '../store';

type ApplicationSession = {
  profile?: { sub?: string; tenantid?: string; role?: unknown };
  accessToken?: string;
  error?: string;
};
const shouldLoadEmployee = (roles: unknown) => {
  const values = Array.isArray(roles) ? roles : [roles];
  return !values.some(
    (role) => typeof role === 'string' && ['admin', 'super-admin'].includes(role.toLowerCase())
  );
};

export default function LoadSession() {
  const dispatch = useDispatch<AppDispatch>();
  const { data, status } = useSession();
  const session = data as ApplicationSession | null;
  const sessionRef = useRef(session);
  const segments = useSelectedLayoutSegments();
  const isPublicRoute = segments.includes('(public-route)');
  const isPayrollEntry =
    `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}` === hrPaths.payroll.runPayroll;
  const initializationVersion = useSelector((state: RootState) => state.auth.initializationVersion);
  const loadedIdentity = useRef<string | null>(null);
  const loadedVersion = useRef<number | null>(null);
  const invalidatedToken = useRef<string | null>(null);
  const previousToken = useRef<string | undefined>(undefined);
  const awaitingInitialSession = useRef(status === 'loading');
  const userId = session?.profile?.sub;
  const tenantId = session?.profile?.tenantid;
  const accessToken = session?.accessToken;
  const sessionError = session?.error;
  const needsEmployee = shouldLoadEmployee(session?.profile?.role);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (status === 'loading') return;
    const owner = status === 'authenticated' && accessToken && !sessionError
      ? webPushOwner(tenantId, userId) : null;
    setWebPushOwner(owner).catch(() => undefined);
  }, [accessToken, sessionError, status, tenantId, userId]);

  useEffect(() => {
    const currentSession = sessionRef.current;
    const freshProviderSession = awaitingInitialSession.current;
    if (status !== 'loading') awaitingInitialSession.current = false;
    const identity = userId ? `${userId}:${tenantId ?? 'host'}` : null;
    const usable = status === 'authenticated' && Boolean(userId && accessToken) && !sessionError;
    if (usable && userId) discardSessionDraftForOtherOwner(`${tenantId}:${userId}`);
    let active = true;
    let contextRequest: ReturnType<ReturnType<typeof loadUser>> | undefined;
    let employeeRequest: ReturnType<ReturnType<typeof getEmployee>> | undefined;
    // A late response from a previous token/identity/route must not invalidate this session.
    const isCurrent = () =>
      active &&
      sessionRef.current?.accessToken === accessToken &&
      sessionRef.current?.profile?.sub === userId &&
      sessionRef.current?.profile?.tenantid === tenantId;
    const clear = () => {
      clearCachedAuthSession();
      dispatch(clearUser());
      dispatch(setCurrentYear({}));
      dispatch(setCurrentBoard({}));
      dispatch(setCurrentMedium({}));
      dispatch(api.util.resetApiState());
      dispatch(openLibraryApi.util.resetApiState());
      loadedIdentity.current = null;
    };
    const expire = (inactiveTenant = false) => {
      const key = accessToken || 'missing-access-token';
      if (invalidatedToken.current === key) return;
      invalidatedToken.current = key;
      clearCachedAuthSession();
      setWebPushOwner(null).catch(() => undefined).finally(() =>
        signOut({ callbackUrl: inactiveTenant ? '/login?reason=tenant-inactive' : '/login' })
      );
    };
    const handleFailure = (failure: unknown) => {
      if (!isCurrent() || typeof failure !== 'object' || failure === null) return;
      const { status: failureStatus, errorCode } = failure as {
        status?: number;
        errorCode?: string;
      };
      const inactiveTenant = failureStatus === 403 && errorCode === 'TENANT_INACTIVE';
      if (failureStatus === 401 || inactiveTenant) {
        clear();
        expire(inactiveTenant);
      }
      // Other bootstrap failures stay fail-closed in Redux, with an explicit retry in route guards.
    };
    const loadEmployee = () => {
      if (!tenantId || !needsEmployee) return;
      employeeRequest = dispatch(getEmployee(currentSession));
      employeeRequest.unwrap().catch(handleFailure);
    };

    if (previousToken.current !== accessToken) {
      clearCachedAuthSession();
      previousToken.current = accessToken;
    }
    if (status === 'unauthenticated' || (status === 'authenticated' && !usable)) {
      clear();
      if (status === 'authenticated' && !isPublicRoute) expire();
      else invalidatedToken.current = null;
    } else if (usable && identity && !isPublicRoute) {
      if (loadedIdentity.current !== identity || loadedVersion.current !== initializationVersion) {
        clear();
        if (freshProviderSession && currentSession) primeTenantSession(currentSession);
        contextRequest = dispatch(loadUser(currentSession));
        contextRequest
          .unwrap()
          .then((result) => {
            if (!isCurrent()) return;
            loadedIdentity.current = identity;
            loadedVersion.current = initializationVersion;
            invalidatedToken.current = null;
            if (result.sessionContext.accountMode === 'tenant') loadEmployee();
          })
          .catch(handleFailure);
      } else {
        loadEmployee();
      }
    }
    return () => {
      active = false;
      contextRequest?.abort();
      employeeRequest?.abort();
    };
  }, [
    dispatch,
    status,
    userId,
    tenantId,
    accessToken,
    sessionError,
    needsEmployee,
    isPublicRoute,
    initializationVersion,
  ]);

  useEffect(() => {
    if (
      !isPayrollEntry ||
      isPublicRoute ||
      status !== 'authenticated' ||
      !userId ||
      !tenantId ||
      !accessToken ||
      sessionError
    ) return undefined;

    // Begin the same academic context reads as the header while session permissions initialize.
    const years = dispatch(yearApi.endpoints.getYear.initiate(undefined));
    const boards = dispatch(boardApi.endpoints.getBoards.initiate(undefined));
    const scope = dispatch(
      userScopeApi.endpoints.getUserScopeHierarchy.initiate({ userId, cacheTenantId: tenantId })
    );
    return () => {
      years.unsubscribe();
      boards.unsubscribe();
      scope.unsubscribe();
    };
  }, [
    dispatch, isPayrollEntry, isPublicRoute, status, userId, tenantId, accessToken,
    sessionError, initializationVersion,
  ]);
  return null;
}
