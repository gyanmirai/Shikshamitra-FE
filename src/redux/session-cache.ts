import { getSession } from 'next-auth/react';

type AuthSession = {
  accessToken?: string;
  error?: string;
  profile?: {
    exp?: number | string;
    sub?: string;
    tenantid?: string;
  } | null;
};

const SESSION_CACHE_TTL_MS = 30_000;
const TOKEN_REFRESH_BUFFER_MS = 60_000;

let cachedSession: AuthSession | null | undefined;
let cacheExpiresAt = 0;
let pendingSession: Promise<AuthSession | null> | null = null;
let cacheRevision = 0;

// A session fetched immediately before SessionProvider mounted skips its loading
// state. Only that exact browser response can prime the cache, once per entry.
const initialSessions = new WeakSet<object>();
export const markInitialSession = (session: object) => initialSessions.add(session);
export const takeInitialSession = (session: object) => initialSessions.delete(session);

export const getAuthSessionCacheRevision = () => cacheRevision;

export const isAuthSessionCacheCurrent = (revision: number, accessToken?: string) =>
  revision === cacheRevision && cachedSession?.accessToken === accessToken;

export const isAuthSessionOwnerCurrent = (revision: number, owner: string) => {
  const profile = cachedSession?.profile;
  return (
    revision === cacheRevision &&
    Boolean(cachedSession?.accessToken && profile?.tenantid && profile.sub) &&
    owner === `${profile?.tenantid}:${profile?.sub}`
  );
};

const getTokenExpiresAt = (session: AuthSession | null) => {
  const exp = Number(session?.profile?.exp);

  if (!Number.isFinite(exp) || exp <= 0) {
    return null;
  }

  return exp * 1000;
};

const getCacheExpiresAt = (session: AuthSession | null) => {
  if (!session) {
    return 0;
  }

  const now = Date.now();
  const ttlExpiresAt = now + SESSION_CACHE_TTL_MS;
  const tokenExpiresAt = getTokenExpiresAt(session);

  if (!tokenExpiresAt) {
    return ttlExpiresAt;
  }

  return Math.min(ttlExpiresAt, Math.max(now, tokenExpiresAt - TOKEN_REFRESH_BUFFER_MS));
};

export const clearCachedAuthSession = () => {
  cacheRevision += 1;
  cachedSession = undefined;
  cacheExpiresAt = 0;
  pendingSession = null;
};

// Only the initial provider fetch can prime this cache, never retained session props.
export const primeTenantSession = (session: AuthSession) => {
  if (!session.accessToken || !session.profile?.tenantid || !session.profile.sub) return;
  const expiresAt = getTokenExpiresAt(session);
  if (!expiresAt || expiresAt <= Date.now() + TOKEN_REFRESH_BUFFER_MS) return;
  cachedSession = session;
  cacheExpiresAt = getCacheExpiresAt(session);
};

export const getCachedAuthSession = async (forceRefresh = false) => {
  const now = Date.now();

  if (!forceRefresh && cachedSession !== undefined && now < cacheExpiresAt) {
    return cachedSession;
  }

  if (pendingSession) {
    return pendingSession;
  }

  const revision = cacheRevision;
  cacheExpiresAt = 0;
  pendingSession = getSession(forceRefresh ? { broadcast: false } : undefined)
    .then((session) => {
      if (revision !== cacheRevision) return null;
      cachedSession = session as AuthSession | null;
      cacheExpiresAt = getCacheExpiresAt(cachedSession);
      return cachedSession;
    })
    .catch((error) => {
      if (revision === cacheRevision) clearCachedAuthSession();
      throw error;
    })
    .finally(() => {
      if (revision === cacheRevision) pendingSession = null;
    });

  return pendingSession;
};
