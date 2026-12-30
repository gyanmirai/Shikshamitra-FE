'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { yearApi } from 'src/redux/year/yearApi';
import { boardApi } from 'src/redux/board/boardApi';
import { isHrWorkspace } from 'src/constants/hr-menus';
import { isLibraryYearWorkspace } from 'src/constants/library-menus';
import { isFinancePolicyWorkspace } from 'src/constants/finance-menu';
import { hostTenantPath } from 'src/constants/host-tenant-menu';
import { userScopeApi } from 'src/redux/userScope/userScopeApi';
import { isSessionRecoveryInProgress } from 'src/redux/auth/session-recovery';
import { hidesAcademicContext } from 'src/layouts/components/global-academic-search/visibility';

type SchoolSession = {
  accessToken?: string;
  error?: string;
  profile?: { sub?: string; tenantid?: string };
};

// Own the picker's mount refresh above the guard. Only the verified header
// consumes these results, applies a selection and handles query errors.
export function AcademicWorkspaceReads() {
  const pathname = usePathname();
  const { data, status } = useSession();
  const session = data as SchoolSession | null;
  const userId = session?.profile?.sub;
  const tenantId = session?.profile?.tenantid;
  // Wait for LoadSession to reset the previous owner's API state. A later
  // account refresh unmounts the header and must also renew its subscriptions.
  const active = useSelector(({ auth }: RootState) =>
    auth.loading
      ? Boolean(auth.currentRequestId && !auth.user)
      : auth.permissionsInitialized &&
        auth.sessionContext?.accountMode === 'tenant' &&
        auth.user?.sub === userId &&
        auth.user?.tenantid === tenantId
  );

  if (
    status !== 'authenticated' ||
    !userId ||
    !tenantId ||
    !session?.accessToken ||
    session.error ||
    !active ||
    isSessionRecoveryInProgress() ||
    isHrWorkspace(pathname) ||
    isFinancePolicyWorkspace(pathname) ||
    pathname.replace(/\/+$/, '') === hostTenantPath ||
    hidesAcademicContext(pathname)
  )
    return null;

  return (
    <AcademicSubscriptions key={`${tenantId}:${userId}`} userId={userId} tenantId={tenantId} />
  );
}

const refresh = { refetchOnMountOrArgChange: true };

function AcademicSubscriptions({ userId, tenantId }: { userId: string; tenantId: string }) {
  const yearsOnly = isLibraryYearWorkspace(usePathname());
  yearApi.endpoints.getYear.useQuerySubscription(undefined, refresh);
  boardApi.endpoints.getBoards.useQuerySubscription(undefined, { ...refresh, skip: yearsOnly });
  userScopeApi.endpoints.getUserScopeHierarchy.useQuerySubscription(
    { userId, cacheTenantId: tenantId, ...(yearsOnly && { yearsOnly: true }) },
    refresh
  );
  return null;
}
