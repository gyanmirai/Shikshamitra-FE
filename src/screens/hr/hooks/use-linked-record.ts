import { useCallback } from 'react';
import { useSearchParams } from 'src/routes/hooks';

const recordId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Reads the record a notification link points to. Clearing it keeps the other address values,
 * so closing the record leaves the page as it is and opening the same notification again works.
 */
export function useLinkedRecord(name: string) {
  const value = useSearchParams()?.get(name) ?? '';
  const clear = useCallback(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
  }, [name]);
  return [recordId.test(value) ? value : '', clear] as const;
}
