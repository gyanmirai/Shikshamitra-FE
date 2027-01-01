import {
  getCachedAuthSession,
  isAuthSessionCacheCurrent,
  getAuthSessionCacheRevision,
} from '../session-cache';

export type AuthenticatorSetup = { setupKey: string; ticket: string };

type Request =
  | { step: 'begin'; password: string; recoveryCode?: string }
  | { step: 'confirm'; ticket: string; code: string };

type Result = Partial<AuthenticatorSetup> & { alreadyEnabled?: boolean; recoveryCodes?: string[] };

type RecoveryCase = { userId: string; caseId: string; twoFactorCode: string };

export function requestRecovery(owner: string, body: RecoveryCase) {
  return sendPrivateRequest<{ ticket?: string }>(owner, 'assisted-recovery/request', body);
}

export function decideRecovery(owner: string, body: RecoveryCase & { ticket: string; approve: boolean }) {
  return sendPrivateRequest<boolean>(owner, 'assisted-recovery/decide', body);
}

// Keep enrollment material out of Redux actions, devtools and query caches.
export async function submitAuthenticator(owner: string, request: Request): Promise<Result> {
  const { step, ...body } = request;
  return sendPrivateRequest<Result>(owner, `me/authenticator/${step}`, body);
}

export async function sendPrivateRequest<T>(owner: string, path: string, body?: object): Promise<T> {
  const revision = getAuthSessionCacheRevision();
  const session = await getCachedAuthSession();
  const token = session?.accessToken;
  const profile = session?.profile;
  if (
    !token ||
    session.error ||
    !profile?.sub ||
    owner !== `${profile.tenantid ?? ''}:${profile.sub}` ||
    !isAuthSessionCacheCurrent(revision, token)
  ) {
    throw new Error('Sign-in changed.');
  }

  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/security/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    redirect: 'error',
    credentials: 'omit',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Verification unavailable.');
  const result: T = response.status === 204 ? undefined : await response.json();
  if (!isAuthSessionCacheCurrent(revision, token)) throw new Error('Sign-in changed.');
  return result;
}
