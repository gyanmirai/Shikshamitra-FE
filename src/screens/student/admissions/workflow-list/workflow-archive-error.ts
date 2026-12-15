/** Older servers may omit the count; never substitute the list's total usage count. */
export function workflowArchiveErrorMessage(error: unknown): string {
  const response = error as any;
  const body = response?.response?.data ?? response?.data ?? response;
  const data = body?.data ?? body?.error?.data;
  const count = data?.ActiveOfferingCount ?? data?.activeOfferingCount;
  if (typeof count === 'number' && Number.isSafeInteger(count) && count > 0) {
    return count === 1
      ? '1 active offering uses this workflow. Deactivate it or change its workflow before archiving.'
      : `${count} active offerings use this workflow. Deactivate them or change their workflow before archiving.`;
  }
  return 'Active offerings use this workflow. Deactivate them or change their workflow before archiving.';
}
