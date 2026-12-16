import { useRef, useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function usePayrollPreviewLocation(month: string) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlRunId = params.get('month') === month ? params.get('previewRunId') || '' : '';
  const page = Math.min(1000000, Math.max(0, Math.floor(Number(params.get('page')) || 0)));
  const pageSize = [10, 25, 50].includes(Number(params.get('pageSize')))
    ? Number(params.get('pageSize'))
    : 25;
  const search = params.get('search') || '';
  const registerCriteria = {
    sort: params.get('registerSort') || undefined,
    descending: params.get('registerDirection') === 'desc',
    reviewState: params.get('registerState') || undefined,
    issueClass: params.get('registerIssue') || undefined,
    issueCode: params.get('registerIssueCode') || undefined,
  };
  const [searchInput, setSearchInput] = useState(search);
  const serializedParams = params.toString();
  const queryState = useRef({
    observed: serializedParams,
    pending: serializedParams,
    writes: new Set<string>(),
  });
  if (queryState.current.observed !== serializedParams) {
    const state = queryState.current;
    state.observed = serializedParams;
    // Preserve later writes when Next acknowledges an intermediate navigation.
    // A navigation we did not issue (including Back/Forward) is authoritative.
    if (!state.writes.has(serializedParams)) {
      state.pending = serializedParams;
      state.writes.clear();
    } else if (state.pending === serializedParams) {
      state.writes.clear();
    } else {
      state.writes.delete(serializedParams);
    }
  }
  const updateQuery = useCallback(
    (updates: Record<string, string | number | null>) => {
      const next = new URLSearchParams(queryState.current.pending);
      Object.entries(updates).forEach(([name, value]) =>
        value === null ? next.delete(name) : next.set(name, String(value))
      );
      queryState.current.pending = next.toString();
      queryState.current.writes.add(next.toString());
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [pathname, router]
  );
  useEffect(() => {
    setSearchInput(search);
  }, [search]);
  useEffect(() => {
    if (searchInput === search) return undefined;
    const timer = setTimeout(
      () => updateQuery({ search: searchInput.trim() || null, page: 0 }),
      350
    );
    return () => clearTimeout(timer);
  }, [search, searchInput, updateQuery]);
  return {
    urlRunId,
    page,
    pageSize,
    search,
    registerCriteria,
    searchInput,
    setSearchInput,
    updateQuery,
  };
}
