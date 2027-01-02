'use client';

import { useRef, useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { useDispatch, useSelector } from 'react-redux';
import { useSelectedLayoutSegments } from 'next/navigation';
import { startRegisterEntry } from 'src/screens/hr/attendance-tracking/register-entry';
import { webPushOwner, setWebPushOwner } from 'src/hooks/notifications/web-push-device';
import { financeEntryPaths, isFinancePolicyWorkspace } from 'src/constants/finance-workspace';
import { isHrWorkspace, approvalWorkflowPath, attendanceTrackingPath } from 'src/constants/hr-workspace';

import { api } from '../service';
import { yearApi } from '../year/yearApi';
import { boardApi } from '../board/boardApi';
import { userScopeApi } from '../userScope/userScopeApi';
import { ACCESS_REFRESH_SECONDS } from './session-activity';
import { openLibraryApi } from '../library/LibraryDataSearch';
import { setCurrentYear, setCurrentBoard, setCurrentMedium } from '../globalState/globalSlice';
import { primeTenantSession, takeInitialSession, clearCachedAuthSession } from '../session-cache';
import { SESSION_EXPIRY_EVENT, discardSessionDraftForOtherOwner } from '../session-draft-recovery';
import { beginSessionRecovery, SESSION_EXPIRED_LOGIN, isSessionRecoveryInProgress } from './session-recovery';
import { loadUser, clearUser, getEmployee, verifySessionAccess, retrySessionInitialization } from './authSlice';

import type { RootState, AppDispatch } from '../store';
import type { RecoveryAcademicContext } from './session-recovery';

type ApplicationSession = {
  profile?: { sub?: string; tenantid?: string; role?: unknown };
  accessToken?: string;
  error?: string;
};
const sessionRoles = (roles: unknown) => {
  const values = Array.isArray(roles) ? roles : [roles];
  return [...new Set(values.filter((role): role is string => typeof role === 'string'))].sort();
};

const accessSnapshot = ({ permissionData, sessionContext }: ReturnType<typeof loadUser.fulfilled>['payload']) =>
  JSON.stringify([
    Object.entries(sessionContext).sort(([a], [b]) => a.localeCompare(b)),
    permissionData.map((grant) => JSON.stringify(grant)).sort(),
  ]);

export default function LoadSession() {
  const dispatch = useDispatch<AppDispatch>();
  const { data, status } = useSession();
  const session = data as ApplicationSession | null;
  const sessionRef = useRef(session);
  const segments = useSelectedLayoutSegments();
  const isPublicRoute = segments.includes('(public-route)');
  const pathname = `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}`;
  const isRegister = pathname === attendanceTrackingPath;
  // InitialWorkspaceReads gives approval settings the first request on direct entry.
  const isHrAcademicEntry =
    isHrWorkspace(pathname) && pathname !== approvalWorkflowPath;
  const isPolicyEntry = isFinancePolicyWorkspace(pathname);
  const isFullFinanceEntry =
    pathname === financeEntryPaths.invoiceReceipt ||
    pathname === financeEntryPaths.adjustments ||
    pathname === financeEntryPaths.concession;
  const isFeeWorklistEntry =
    pathname === financeEntryPaths.feeRefund || pathname === financeEntryPaths.feeCollection;
  const isAcademicEntry = isHrAcademicEntry || isPolicyEntry || isFullFinanceEntry || isFeeWorklistEntry;
  const initializationVersion = useSelector((state: RootState) => state.auth.initializationVersion);
  const academicContext = useSelector((state: RootState) => state.globalState as RecoveryAcademicContext);
  const previousAcademicContext = useRef(academicContext);
  previousAcademicContext.current = academicContext;
  const loadedIdentity = useRef<string | null>(null);
  const registerReads = useRef<Promise<void> | null>(null);
  const verifiedAccess = useRef<string | null>(null);
  const verifiedAt = useRef(0);
  const resumePending = useRef(false);
  const verification = useRef<ReturnType<ReturnType<typeof verifySessionAccess>> | null>(null);
  const loadedVersion = useRef<number | null>(null);
  const invalidatedToken = useRef<string | null>(null);
  const previousToken = useRef<string | undefined>(undefined);
  const awaitingInitialSession = useRef(status === 'loading');
  const previousOwner = useRef<ApplicationSession['profile']>(undefined);
  const userId = session?.profile?.sub;
  const tenantId = session?.profile?.tenantid;
  const accessToken = session?.accessToken;
  const sessionError = session?.error;
  const roles = sessionRoles(session?.profile?.role);
  const identity = userId ? JSON.stringify([userId, tenantId ?? null, roles]) : null;
  const needsEmployee = !roles.some((role) => ['admin', 'super-admin'].includes(role.toLowerCase()));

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
      verifiedAccess.current = null;
      resumePending.current = false;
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
    } else if (usable && isPublicRoute && loadedIdentity.current && loadedIdentity.current !== identity) {
      clear();
    } else if (usable && identity && !isPublicRoute && !isSessionRecoveryInProgress()) {
      if (loadedIdentity.current !== identity || loadedVersion.current !== initializationVersion) {
        clear();
        if (freshProviderSession && currentSession) primeTenantSession(currentSession);
        const directRegister = () =>
          window.location.pathname.replace(/\/+$/, '') === attendanceTrackingPath &&
          !window.location.search;
        // The small query definition travels with the session code. Keep the
        // screen and editors lazy, and check the route again after verification.
        const register = directRegister();
        contextRequest = dispatch(
          loadUser(register ? { ...currentSession, batchWorkspaceEntry: true } : currentSession)
        );
        contextRequest
          .unwrap()
          .then(async (result) => {
            if (!isCurrent()) return;
            loadedIdentity.current = identity;
            verifiedAccess.current = accessSnapshot(result);
            verifiedAt.current = Date.now();
            loadedVersion.current = initializationVersion;
            invalidatedToken.current = null;
            if (result.sessionContext.accountMode === 'tenant') loadEmployee();
            if (!register) return;
            // The last response may be the year or scope. Reuse both live reads
            // and recheck the session and route before starting the register.
            await registerReads.current;
            if (isCurrent() && directRegister() && !isSessionRecoveryInProgress()) {
              dispatch(startRegisterEntry(result.sessionContext));
            }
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
    identity,
    userId,
    tenantId,
    accessToken,
    sessionError,
    needsEmployee,
    isPublicRoute,
    initializationVersion,
  ]);

  useEffect(() => () => {
      verification.current?.abort();
      verification.current = null;
    }, [identity, accessToken, isPublicRoute, status, initializationVersion]);

  useEffect(() => {
    if (isPublicRoute || status !== 'authenticated') return undefined;
    const onVisibilityChange = () => {
      verification.current?.abort();
      verification.current = null;
      resumePending.current = document.visibilityState === 'visible' && !!loadedIdentity.current;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resumePending.current = false;
    };
  }, [isPublicRoute, status]);

  useEffect(() => {
    // Allow for variable session and permission response times between provider polls.
    const due = Date.now() - verifiedAt.current >= (ACCESS_REFRESH_SECONDS - 30) * 1000;
    if (verification.current || (!resumePending.current && !due) || !session || !identity ||
        loadedIdentity.current !== identity || isPublicRoute || document.visibilityState !== 'visible' ||
        isSessionRecoveryInProgress()) return;

    const request = dispatch(verifySessionAccess(session));
    verification.current = request;
    const timeout = window.setTimeout(() => request.abort(), 15_000);
    request.then((result) => {
      window.clearTimeout(timeout);
      if (verification.current !== request) return;
      verification.current = null;
      if (isSessionRecoveryInProgress()) return;
      resumePending.current = false;
      verifiedAt.current = Date.now();
      if (!verifySessionAccess.fulfilled.match(result) || accessSnapshot(result.payload) !== verifiedAccess.current) {
        dispatch(retrySessionInitialization());
      }
    });
  }, [dispatch, identity, session, isPublicRoute, initializationVersion]);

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
    registerReads.current = isRegister ? Promise.all([years, scope]).then(() => undefined) : null;
    return () => {
      registerReads.current = null;
      years.unsubscribe();
      boards?.unsubscribe();
      scope.unsubscribe();
    };
  }, [
    dispatch, isRegister, isAcademicEntry, isHrAcademicEntry, isPolicyEntry, isFullFinanceEntry, isPublicRoute, status, identity, userId, tenantId, accessToken,
    sessionError, initializationVersion,
  ]);
  return null;
}
