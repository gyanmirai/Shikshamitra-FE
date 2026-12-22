export const SESSION_EXPIRY_EVENT = 'shikshamitra:session-expired';

const RECOVERY_WINDOW_MS = 15 * 60_000;

let draft: { owner: string; key: string; value: unknown } | undefined;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

function clearDraft() {
  clearTimeout(expiryTimer);
  expiryTimer = undefined;
  draft = undefined;
}

export function retainSessionDraft<T>(owner: string, key: string, value: T) {
  clearDraft();
  draft = { owner, key, value };
  expiryTimer = setTimeout(clearDraft, RECOVERY_WINDOW_MS);
}

export function discardSessionDraftForOtherOwner(owner: string) {
  if (draft && draft.owner !== owner) clearDraft();
}

export function hasSessionDraftForOwner(owner: string) {
  return draft?.owner === owner;
}

export function takeSessionDraft<T>(owner: string, key: string): T | undefined {
  discardSessionDraftForOtherOwner(owner);
  if (draft?.key !== key) return undefined;
  const value = draft.value as T;
  clearDraft();
  return value;
}
