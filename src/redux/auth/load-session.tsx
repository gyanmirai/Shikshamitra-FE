'use client';

import { useRef, useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { useDispatch, useSelector } from 'react-redux';
import { useSelectedLayoutSegments } from 'next/navigation';
import { hrPaths, isHrWorkspace } from 'src/constants/hr-menus';
import { financePaths, isFinancePolicyWorkspace } from 'src/constants/finance-menu';
import { webPushOwner, setWebPushOwner } from 'src/hooks/notifications/web-push-device';

import { api } from '../service';
import { yearApi } from '../year/yearApi';
import { boardApi } from '../board/boardApi';
import { userScopeApi } from '../userScope/userScopeApi';
import { openLibraryApi } from '../library/LibraryDataSearch';
import { loadUser, clearUser, getEmployee } from './authSlice';
import { setCurrentYear, setCurrentBoard, setCurrentMedium } from '../globalState/globalSlice';
import { primeTenantSession, takeInitialSession, clearCachedAuthSession } from '../session-cache';
import { SESSION_EXPIRY_EVENT, discardSessionDraftForOtherOwner } from '../session-draft-recovery';
import { beginSessionRecovery, SESSION_EXPIRED_LOGIN, isSessionRecoveryInProgress } from './session-recovery';

import type { RootState, AppDispatch } from '../store';
import type { RecoveryAcademicContext } from './session-recovery';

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
  const pathname = `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}`;
  // InitialWorkspaceReads gives approval settings the first request on direct entry.
  const isHrAcademicEntry =
    isHrWorkspace(pathname) && pathname !== hrPaths.payroll.settings.approvalWorkflow;
  const isPolicyEntry = isFinancePolicyWorkspace(pathname);
  const isFullFinanceEntry =
    pathname === financePaths.invoiceReceipt ||
    pathname === financePaths.fees.adjustments ||
    pathname === financePaths.concession;
  const isFeeWorklistEntry = pathname === financePaths.feeRefund || pathname === financePaths.feeCollection;
  const isAcademicEntry = isHrAcademicEntry || isPolicyEntry || isFullFinanceEntry || isFeeWorklistEntry;
  const initializationVersion = useSelector((state: RootState) => state.auth.initializationVersion);
  const academicContext = useSelector((state: RootState) => state.globalState as RecoveryAcademicContext);
  const previousAcademicContext = useRef(academicContext);
  previousAcademicContext.current = academicContext;
  const loadedIdentity = useRef<string | null>(null);
  const loadedVersion = useRef<number | null>(null);
  const invalidatedToken = useRef<string | null>(null);
  const previousToken = useRef<string | undefined>(undefined);
  const awaitingInitialSession = useRef(status === 'loading');
  const previousOwner = useRef<ApplicationSession['profile']>(undefined);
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
    const freshProviderSession =
      (currentSession && takeInitialSession(currentSession)) || awaitingInitialSession.current;
    if (status !== 'loading') awaitingInitialSession.current = false;
    const identity = userId ? `${userId}:${tenantId ?? 'host'}` : null;
    const usable = status === 'authenticated' && Boolean(userId && accessToken) && !sessionError;
    if (usable && userId) discardSessionDraftForOtherOwner(`${tenantId}:${userId}`);
    if (usable) previousOwner.current = currentSession?.profile;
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
      if (!inactiveTenant && !beginSessionRecovery(
        currentSession?.profile?.sub ? currentSession.profile : previousOwner.current,
        previousAcademicContext.current
      )) return;
      const retainedDraft = !inactiveTenant &&
        !window.dispatchEvent(new Event(SESSION_EXPIRY_EVENT, { cancelable: true }));
      clearCachedAuthSession();
      setWebPushOwner(null).catch(() => undefined).finally(() =>
        signOut({
          callbackUrl: inactiveTenant ? '/login?reason=tenant-inactive' : SESSION_EXPIRED_LOGIN,
          ...(retainedDraft ? { redirect: false } : {}),
        })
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
        expire(inactiveTenant);
        clear();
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
      if (status === 'authenticated' && !isPublicRoute) expire();
      else invalidatedToken.current = null;
      clear();
    } else if (usable && identity && !isPublicRoute && !isSessionRecoveryInProgress()) {
      if (loadedIdentity.current !== identity || loadedVersion.current !== initializationVersion) {
        clear();
        if (freshProviderSession && currentSession) primeTenantSession(currentSession);
        const directRegister = () =>
          window.location.pathname.replace(/\/+$/, '') === hrPaths.attendance.attendanceTracking &&
          !window.location.search;
        // Load only the direct register's query code during session verification.
        // If the chunk is unavailable the protected screen still owns its read.
        const register = directRegister()
          ? import('src/screens/hr/attendance-tracking/register-entry').catch(() => null)
          : null;
        contextRequest = dispatch(
          loadUser(register ? { ...currentSession, batchWorkspaceEntry: true } : currentSession)
        );
        contextRequest
          .unwrap()
          .then((result) => {
            if (!isCurrent()) return;
            loadedIdentity.current = identity;
            loadedVersion.current = initializationVersion;
            invalidatedToken.current = null;
            register?.then((entry) => {
              if (entry && isCurrent() && directRegister() && !isSessionRecoveryInProgress()) {
                dispatch(entry.startRegisterEntry(result.sessionContext));
              }
            });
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
      !isAcademicEntry ||
      isPublicRoute ||
      status !== 'authenticated' ||
      !userId ||
      !tenantId ||
      !accessToken ||
      sessionError
    ) return undefined;

    // Begin the same academic context reads as the header while session permissions initialize.
    const years = dispatch(yearApi.endpoints.getYear.initiate(undefined));
    const boards = isFullFinanceEntry ? dispatch(boardApi.endpoints.getBoards.initiate(undefined)) : undefined;
    const scope = dispatch(
      userScopeApi.endpoints.getUserScopeHierarchy.initiate({
        userId,
        cacheTenantId: tenantId,
        ...(!isFullFinanceEntry && { yearsOnly: true }),
      })
    );
    return () => {
      years.unsubscribe();
      boards?.unsubscribe();
      scope.unsubscribe();
    };
  }, [
    dispatch, isAcademicEntry, isHrAcademicEntry, isPolicyEntry, isFullFinanceEntry, isPublicRoute, status, userId, tenantId, accessToken,
    sessionError, initializationVersion,
  ]);
  return null;
}
