export const SESSION_EXPIRED_MESSAGE = 'Your session expired. Sign in again to continue.';
export const SESSION_EXPIRED_LOGIN = '/login?reason=session-expired';

export type SessionOwner = { sub?: string; tenantid?: string | null };
export type RecoveryAcademicContext = {
  currentYear?: { id?: string };
  currentBoard?: { id?: string };
  currentMedium?: { id?: string };
};

const STORAGE_KEY = 'shikshamitra.session-recovery';
const ACADEMIC_STORAGE_KEY = `${STORAGE_KEY}.academic-context`;
const RECOVERY_TTL_MS = 30 * 60 * 1000;
let recoveryInProgress = false;

export const isSessionRecoveryInProgress = () => recoveryInProgress;

const getOwnerKey = (owner?: SessionOwner | null) =>
  owner?.sub ? `${owner.tenantid ?? 'host'}:${owner.sub}` : null;

function safeDestination(path: unknown): string | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  const url = new URL(path, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    /^\/(?:login|api|forgot-password|reset-password)(?:\/|$)/.test(url.pathname)
  ) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function beginSessionRecovery(owner?: SessionOwner | null, context?: RecoveryAcademicContext) {
  if (typeof window === 'undefined' || recoveryInProgress) return false;
  recoveryInProgress = true;
  try {
    const path = safeDestination(
      `${window.location.pathname}${window.location.search}${window.location.hash}`
    );
    const key = getOwnerKey(owner);
    if (path && key) {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ owner: key, path, at: Date.now() }));
    } else window.sessionStorage.removeItem(STORAGE_KEY);
    const yearId = context?.currentYear?.id;
    const boardId = context?.currentBoard?.id;
    const mediumId = context?.currentMedium?.id;
    if (window.location.pathname === '/academic/courseSubjects' && key && yearId && boardId && mediumId) {
      window.sessionStorage.setItem(ACADEMIC_STORAGE_KEY, JSON.stringify({ owner: key, yearId, boardId, mediumId, at: Date.now() }));
    } else window.sessionStorage.removeItem(ACADEMIC_STORAGE_KEY);
  } catch {
    // The expiry notice remains available when browser storage is disabled.
  }
  return true;
}

export function takeAcademicRecoveryContext(owner: SessionOwner) {
  try {
    const stored = window.sessionStorage.getItem(ACADEMIC_STORAGE_KEY);
    window.sessionStorage.removeItem(ACADEMIC_STORAGE_KEY);
    if (!stored) return null;
    const recovery = JSON.parse(stored);
    if (
      recovery.owner !== getOwnerKey(owner) ||
      typeof recovery.at !== 'number' || recovery.at > Date.now() || Date.now() - recovery.at > RECOVERY_TTL_MS ||
      typeof recovery.yearId !== 'string' || typeof recovery.boardId !== 'string' || typeof recovery.mediumId !== 'string'
    ) return null;
    return { yearId: recovery.yearId as string, boardId: recovery.boardId as string, mediumId: recovery.mediumId as string };
  } catch {
    return null;
  }
}

export function takeSessionRecoveryDestination(owner?: SessionOwner | null) {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    if (!stored) return null;
    const recovery = JSON.parse(stored);
    if (
      recovery.owner !== getOwnerKey(owner) ||
      typeof recovery.at !== 'number' ||
      recovery.at > Date.now() ||
      Date.now() - recovery.at > RECOVERY_TTL_MS
    ) {
      window.sessionStorage.removeItem(ACADEMIC_STORAGE_KEY);
      return null;
    }
    return safeDestination(recovery.path);
  } catch {
    return null;
  }
}

export function resetSessionRecovery() {
  recoveryInProgress = false;
}

export function navigateAfterSessionRecovery(destination: string) {
  // A new document discards the old router, subscriptions and form guard closures.
  window.location.replace(destination);
}
