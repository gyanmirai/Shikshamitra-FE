'use client';

import type { SettingsProviderProps } from 'src/components/settings/types';

import { lazy, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { isHrWorkspace } from 'src/constants/hr-workspace';

import { WorkspaceAccessProgress } from './providers';

// LoadSession is a sibling, so it can start school access while the shell loads.
const loadShell = () => import('./workspace-shell');
const preload = typeof window !== 'undefined' ? loadShell() : undefined;
// Observe pre-render failures here. React.lazy surfaces them through the error boundary.
preload?.catch(() => undefined);
const WorkspaceShell = lazy(() => preload ?? loadShell());

export function AppShell(props: SettingsProviderProps) {
  const hr = isHrWorkspace(usePathname());
  return (
    <Suspense fallback={hr ? <WorkspaceAccessProgress workspace="HR" /> : null}>
      <WorkspaceShell {...props} />
    </Suspense>
  );
}
