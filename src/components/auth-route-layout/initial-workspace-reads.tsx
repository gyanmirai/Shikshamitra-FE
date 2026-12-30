'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';
import { studentPaths } from 'src/constants/student-menu';
import { libraryPaths } from 'src/constants/library-menus';
import {
  useMemo,
  useState,
  useEffect,
  useContext,
  useCallback,
  createContext,
  startTransition,
} from 'react';

import { NavigationPending } from '../nav-section/navigation-pending';

const PendingEntry = createContext<{ release: () => void; deferPicker: boolean } | null>(null);
const priorityPaths = new Set([
  hrPaths.attendance.attendanceTracking,
  hrPaths.employee.list,
  hrPaths.payroll.settings.approvalWorkflow,
  libraryPaths.dashboard,
  libraryPaths.allBooks,
  libraryPaths.members,
  studentPaths.dashboard,
]);

// Only a direct entry competes with the first wave of workspace reads. Keep the
// existing header mounted on client navigation, retries and background refreshes.
export function InitialWorkspaceReads({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/+$/, '');
  const [initialPath, setInitialPath] = useState(() => (priorityPaths.has(path) ? path : null));
  const pending = initialPath === path;
  const approvalEntry = pending && path === hrPaths.payroll.settings.approvalWorkflow;
  const deferPicker = approvalEntry || path === hrPaths.attendance.attendanceTracking;
  const release = useCallback(() => setInitialPath(null), []);
  const entry = useMemo(
    () => (pending ? { release, deferPicker } : null),
    [deferPicker, pending, release]
  );

  useEffect(() => {
    if (!initialPath) return undefined;
    if (!approvalEntry) {
      // Let the page subscribe first, even when access is denied or a year is missing.
      if (pending) startTransition(release);
      else release();
      return undefined;
    }
    // A failed route boundary or slow API must never hold the header indefinitely.
    const deadline = window.setTimeout(release, 2000);
    return () => window.clearTimeout(deadline);
  }, [approvalEntry, initialPath, pending, release]);

  return (
    <PendingEntry.Provider value={entry}>
      <NavigationPending.Provider value={pending && !approvalEntry}>
        {children}
      </NavigationPending.Provider>
    </PendingEntry.Provider>
  );
}

export const useWorkspaceReadsDeferred = () => useContext(PendingEntry) !== null;
export const useAcademicPickerDeferred = () => useContext(PendingEntry)?.deferPicker ?? false;

export function useReleaseWorkspaceReads(ready: boolean) {
  const release = useContext(PendingEntry)?.release;
  useEffect(() => {
    if (ready) release?.();
  }, [ready, release]);
}
