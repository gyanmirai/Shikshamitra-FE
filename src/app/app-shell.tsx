'use client';

import type { RootState } from 'src/redux/store';
import type { SettingsProviderProps } from 'src/components/settings/types';

import { lazy, Suspense } from 'react';
import { useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import { tenantApi } from 'src/redux/tenant/tenantApi';
import { schoolIdentityApi } from 'src/redux/InstituteSetup/schoolIdentityApi';
import { isHrWorkspace, attendanceTrackingPath } from 'src/constants/hr-workspace';
import { useToastPreferencesRead } from 'src/components/toast/use-toast-preferences-read';

import { WorkspaceAccessProgress } from './providers';

// LoadSession is a sibling, so it can start school access while the shell loads.
const loadShell = () => import('./workspace-shell');
const preload = typeof window !== 'undefined' ? loadShell() : undefined;
// Observe pre-render failures here. React.lazy surfaces them through the error boundary.
preload?.catch(() => undefined);
const WorkspaceShell = lazy(() => preload ?? loadShell());

// The navigation hooks use these same tenant-specific keys. Keep the logo
// subscribed through the handoff because its unused cache lifetime is zero.
function RegisterBrandReads() {
  const tenantId = useSelector(({ auth }: RootState) =>
    auth.isAuthenticated && auth.sessionContext?.accountMode === 'tenant'
      ? auth.sessionContext.tenantId
      : undefined
  );
  tenantApi.endpoints.getTenantById.useQuerySubscription(tenantId || skipToken);
  schoolIdentityApi.endpoints.getSchoolBrandingImage.useQuerySubscription(
    tenantId ? { kind: 'logo', tenantId, navigation: true } : skipToken
  );
  return null;
}

export function AppShell(props: SettingsProviderProps) {
  const path = usePathname();
  const hr = isHrWorkspace(path);
  const preferences = useToastPreferencesRead(path);
  return (
    <>
      {path.replace(/\/+$/, '') === attendanceTrackingPath && <RegisterBrandReads />}
      <Suspense fallback={hr ? <WorkspaceAccessProgress workspace="HR" /> : null}>
        <WorkspaceShell {...props} preferences={preferences} />
      </Suspense>
    </>
  );
}
