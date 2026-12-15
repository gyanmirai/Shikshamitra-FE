import { useState, useEffect } from 'react';

/** Retain counts across status/page requests, never across academic or search scopes. */
export function useFinanceStatusCounts<T extends Record<string | number, number | undefined>>(
  scopeKey: string,
  counts: T | undefined
): T | undefined {
  const [snapshot, setSnapshot] = useState({ scopeKey, counts });

  useEffect(() => {
    setSnapshot((previous) => {
      const next = counts ?? (previous.scopeKey === scopeKey ? previous.counts : undefined);
      if (
        previous.scopeKey === scopeKey &&
        JSON.stringify(previous.counts) === JSON.stringify(next)
      ) {
        return previous;
      }
      return { scopeKey, counts: next };
    });
  }, [scopeKey, counts]);

  return counts ?? (snapshot.scopeKey === scopeKey ? snapshot.counts : undefined);
}
