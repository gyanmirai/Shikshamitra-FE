// src/redux/services/api.ts

import type { FetchArgs } from '@reduxjs/toolkit/query/react';

import { toast } from 'sonner';
import { signOut } from 'next-auth/react';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { UPLOAD_UNAVAILABLE_MESSAGE } from 'src/utils/api-problem-details';
import { setWebPushOwner } from 'src/hooks/notifications/web-push-device';

import { retrySessionInitialization } from './auth/authSlice';
import { tagTypes } from './tagTypes';
import { SESSION_EXPIRY_EVENT } from './session-draft-recovery';
import { isHostSessionContext } from './host-tenants/session-context';
import { normalizePermissionResponse } from './normalize-permission-response';
import {
  beginSessionRecovery,
  SESSION_EXPIRED_LOGIN,
  SESSION_EXPIRED_MESSAGE,
  isSessionRecoveryInProgress,
} from './auth/session-recovery';
import {
  getCachedAuthSession,
  clearCachedAuthSession,
  isAuthSessionCacheCurrent,
  isAuthSessionOwnerCurrent,
  getAuthSessionCacheRevision,
} from './session-cache';

import type { SessionOwner, RecoveryAcademicContext } from './auth/session-recovery';

// 🔹 Base query (like axios base config)
// Note: Content-Type is NOT set globally — it's set per-request in baseQueryWithAuth
// so that FormData requests (file uploads) can have Content-Type auto-set by the browser
// (with the correct multipart boundary), while JSON requests get application/json.
const queryConfig = {
  baseUrl: `${process.env.NEXT_PUBLIC_API_URL}/api`,
  credentials: 'include', //  send cookies
} as const;
const rawBaseQuery = fetchBaseQuery(queryConfig);

// fetchBaseQuery decodes a cloned response as text, even for a binary response handler.
// Consume successful files once and leave errors on the normal parser and auth path.
const binaryBaseQuery: typeof rawBaseQuery = async (args, api, options) => {
  let file: Response | undefined;
  const read = fetchBaseQuery({
    ...queryConfig,
    fetchFn: async (input, init) => {
      const response = await fetch(input, init);
      if (!response.ok) return response;
      file = response;
      return new Response(null, { status: response.status, headers: response.headers });
    },
  });
  const result = await read(args, api, options);
  return file && !result.error ? { ...result, data: file } : result;
};

const expiredSessionError = () => ({
  status: 401 as const,
  data: { errorCode: 'SESSION_EXPIRED', message: SESSION_EXPIRED_MESSAGE, detail: SESSION_EXPIRED_MESSAGE },
});

// 🔹 Custom baseQuery (like interceptors)
export const baseQueryWithAuth: typeof rawBaseQuery = async (
  args,
  api,
  extraOptions: { binaryDownload?: boolean }
) => {
  try {
    const sessionRevision = getAuthSessionCacheRevision();
    let sessionAccessToken: string | undefined;
    let sessionOwner: SessionOwner | undefined;
    const signOutCurrentSession = async (inactiveTenant = false) => {
      const { globalState } = api.getState() as { globalState?: RecoveryAcademicContext };
      if (!inactiveTenant && !beginSessionRecovery(sessionOwner, globalState)) return;
      const retainedDraft = !inactiveTenant && typeof window !== 'undefined' &&
        !window.dispatchEvent(new Event(SESSION_EXPIRY_EVENT, { cancelable: true }));
      clearCachedAuthSession();
      api.dispatch({ type: 'auth/clearUser' });
      api.dispatch({ type: 'globalState/setCurrentYear', payload: {} });
      api.dispatch({ type: 'globalState/setCurrentBoard', payload: {} });
      api.dispatch({ type: 'globalState/setCurrentMedium', payload: {} });
      if (inactiveTenant) {
        toast.error('This school is inactive. Contact the platform administrator.');
      } else if (retainedDraft) {
        toast.error('Your session has expired. Sign in again in this tab and reopen the chapter to recover your draft.');
      }
      await setWebPushOwner(null).catch(() => undefined);
      await signOut({
        callbackUrl: inactiveTenant ? '/login?reason=tenant-inactive' : SESSION_EXPIRED_LOGIN,
        ...(retainedDraft ? { redirect: false } : {}),
      });
    };
    //  Request interceptor logic
    const headers: any = {
      accept: '*/*',
      ...((args as FetchArgs)?.headers || {}),
    };

    if (typeof window !== 'undefined') {
      if (isSessionRecoveryInProgress()) return { error: expiredSessionError() };
      const session: any = await getCachedAuthSession();
      const token = session?.accessToken;
      const expectedOwner = (args as FetchArgs & { expectedSessionOwner?: string })?.expectedSessionOwner;
      const profile = session?.profile;

      // An account change can invalidate an in-flight session lookup. Do not
      // continue that request anonymously or attach the replacement account.
      if (
        !isAuthSessionCacheCurrent(sessionRevision, token) ||
        (expectedOwner && (!token || expectedOwner !== `${profile?.tenantid}:${profile?.sub}`))
      ) {
        return {
          error: {
            status: 'CUSTOM_ERROR',
            error: 'The authentication session changed. Please retry the request.',
          },
        };
      }
      sessionAccessToken = token;
      sessionOwner = profile ?? (api.getState() as { auth?: { user?: SessionOwner } }).auth?.user;

      if (session?.error || (!token && sessionOwner?.sub)) {
        await signOutCurrentSession();
        return { error: expiredSessionError() };
      }

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    //  Detect non-JSON bodies (file uploads or form-encoded data)
    // For FormData: browser auto-sets multipart/form-data with correct boundary
    // For URLSearchParams: browser auto-sets application/x-www-form-urlencoded
    // For everything else: set application/json so RTK Query serializes the body.
    const argBody =
      typeof args !== 'string' ? ((args as any).body ?? (args as any).data) : undefined;
    const isNonJsonBody = argBody instanceof FormData || argBody instanceof URLSearchParams;

    // Only set Content-Type: application/json if there is a body and it's not FormData/URLSearchParams
    // This avoids CORS preflight issues on GET requests (which have no body)
    if (argBody && !isNonJsonBody) {
      headers['Content-Type'] = 'application/json';
    }

    //  Call API
    const query = extraOptions?.binaryDownload ? binaryBaseQuery : rawBaseQuery;
    const result = await query(
      {
        ...(typeof args === 'string' ? { url: args } : args),
        headers: {
          ...(typeof args !== 'string' ? args.headers : {}),
          ...headers,
        },
        ...((args as any)?.data ? { body: (args as any)?.data } : {}),
      },
      api,
      extraOptions
    );

    //  Response interceptor logic
    if (result.error) {
      const responseError = result.error;
      const { status } = responseError;
      const data = responseError.data as { errorCode?: string } | undefined;
      if (
        argBody instanceof FormData &&
        (status === 503 || (status === 'PARSING_ERROR' && responseError.originalStatus === 503))
      ) {
        const problem = data && typeof data === 'object' ? data : {};
        result.error = { status: 503, data: { ...problem, detail: UPLOAD_UNAVAILABLE_MESSAGE } };
        return result;
      }
      const isCurrentSession =
        typeof window === 'undefined' ||
        isAuthSessionCacheCurrent(sessionRevision, sessionAccessToken);
      if (isCurrentSession && status === 403 && data?.errorCode === 'MFA_ENROLLMENT_REQUIRED') {
        api.dispatch(retrySessionInitialization());
        return result;
      }
      if (isCurrentSession && status === 403 && data?.errorCode === 'TENANT_INACTIVE') {
        await signOutCurrentSession(true);
      }

      const unauthorized =
        status === 401 || (status === 'PARSING_ERROR' && responseError.originalStatus === 401);
      if (isCurrentSession && unauthorized && typeof window !== 'undefined') {
        const current = await getCachedAuthSession(true).catch(() => undefined);
        if (current === undefined || !isAuthSessionCacheCurrent(sessionRevision, current?.accessToken)) {
          return result;
        }
        const currentOwner = current?.profile?.sub
          ? `${current.profile.tenantid}:${current.profile.sub}`
          : undefined;
        const requestOwner = sessionOwner?.sub
          ? `${sessionOwner.tenantid}:${sessionOwner.sub}`
          : undefined;
        const usable = Boolean(current?.accessToken && !current.error);
        if ((currentOwner && currentOwner !== requestOwner) || (usable && !currentOwner)) return result;

        const context = usable
          ? await rawBaseQuery(
              { url: '/host/session-context', headers: { Authorization: `Bearer ${current?.accessToken}` } },
              api,
              extraOptions
            )
          : undefined;
        if (!isAuthSessionCacheCurrent(sessionRevision, current?.accessToken)) return result;

        if (!usable || context?.meta?.response?.status === 401) {
          result.error = { status: 401, data: { ...data, ...expiredSessionError().data } };
          await signOutCurrentSession();
        } else if (
          context?.error?.status === 403 &&
          (context.error.data as { errorCode?: string } | undefined)?.errorCode === 'TENANT_INACTIVE'
        ) {
          result.error = context.error;
          await signOutCurrentSession(true);
        } else {
          const verified = isHostSessionContext(context?.data) &&
            context.data.tenantId === (current?.profile?.tenantid ?? null);
          const detail = verified
            ? 'Your session is still active. Please try the request again.'
            : 'Authentication could not be verified. Check your connection and try again.';
          result.error = { status: 401, data: { ...data, detail } };
        }
      }

      result.error = await normalizePermissionResponse(result.error, api.endpoint);
    }

    if (extraOptions?.binaryDownload && !result.error) {
      const owner = `${sessionOwner?.tenantid}:${sessionOwner?.sub}`;
      const isCurrent = () => !api.signal.aborted && isAuthSessionOwnerCurrent(sessionRevision, owner);
      if (!isCurrent()) {
        await (result.data as Response).body?.cancel();
        return {
          error: {
            status: 'CUSTOM_ERROR',
            error: 'The authentication session changed. Please retry the request.',
          },
        };
      }
      result.data = { response: result.data, isCurrent };
    }
    return result;
  } catch (error) {
    return {
      error: {
        status: 'FETCH_ERROR',
        error: 'Something went wrong',
      },
    };
  }
};

// 🔹 Create API
export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithAuth,
  tagTypes,
  endpoints: () => ({}), // endpoints injected later
});
