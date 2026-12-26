'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';
import { useState, useEffect, useContext, useCallback, createContext } from 'react';

const PendingEntry = createContext<(() => void) | null>(null);

// Only a direct entry competes with the first wave of workspace reads. Keep the
// existing header mounted on client navigation, retries and background refreshes.
export function InitialWorkspaceReads({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const approvalEntry = pathname.replace(/\/+$/, '') === hrPaths.payroll.settings.approvalWorkflow;
  const [pending, setPending] = useState(approvalEntry);
  const release = useCallback(() => setPending(false), []);

  useEffect(() => {
    if (!pending) return undefined;
    if (!approvalEntry) {
      release();
      return undefined;
    }
    // A failed route boundary or slow API must never hold the header indefinitely.
    const deadline = window.setTimeout(release, 2000);
    return () => window.clearTimeout(deadline);
  }, [approvalEntry, pending, release]);

  return (
    <PendingEntry.Provider value={approvalEntry && pending ? release : null}>
      {children}
    </PendingEntry.Provider>
  );
}

export const useWorkspaceReadsDeferred = () => useContext(PendingEntry) !== null;

export function useReleaseWorkspaceReads(ready: boolean) {
  const release = useContext(PendingEntry);
  useEffect(() => {
    if (ready) release?.();
  }, [ready, release]);
}
