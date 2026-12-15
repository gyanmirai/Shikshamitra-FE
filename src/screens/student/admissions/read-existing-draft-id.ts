export function readExistingDraftId(error: unknown) {
  type DraftData = { DraftId?: unknown; draftId?: unknown };
  type ErrorBody = { data?: DraftData; error?: { data?: DraftData } };
  const value = error as { data?: ErrorBody; response?: { data?: ErrorBody } } | null;
  const body = value?.response?.data ?? value?.data;
  const data = body?.error?.data ?? body?.data;
  const id = data?.DraftId ?? data?.draftId;
  return typeof id === 'string' && id.trim() ? id : undefined;
}
