'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';
import { useState, useEffect, useContext, useCallback, createContext, startTransition } from 'react';

import { NavigationPending } from '../nav-section/navigation-pending';

const PendingEntry = createContext<(() => void) | null>(null);

// Only a direct entry competes with the first wave of workspace reads. Keep the
// existing header mounted on client navigation, retries and background refreshes.
export function InitialWorkspaceReads({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/+$/, '');
  const [initialPath, setInitialPath] = useState(() =>
    path === hrPaths.attendance.attendanceTracking || path === hrPaths.payroll.settings.approvalWorkflow
      ? path
      : null
  );
  const registerEntry = initialPath === path && path === hrPaths.attendance.attendanceTracking;
  const approvalEntry = initialPath === path && path === hrPaths.payroll.settings.approvalWorkflow;
  const release = useCallback(() => setInitialPath(null), []);

  useEffect(() => {
    if (!initialPath) return undefined;
    if (!approvalEntry) {
      // Let the guarded page's own subscription mount first. Never wait for
      // the register response, since access or academic selection can block it.
      if (registerEntry) startTransition(release);
      else release();
      return undefined;
    }
    // A failed route boundary or slow API must never hold the header indefinitely.
    const deadline = window.setTimeout(release, 2000);
    return () => window.clearTimeout(deadline);
  }, [approvalEntry, initialPath, registerEntry, release]);

  return (
    <PendingEntry.Provider value={approvalEntry || registerEntry ? release : null}>
      <NavigationPending.Provider value={registerEntry}>{children}</NavigationPending.Provider>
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
