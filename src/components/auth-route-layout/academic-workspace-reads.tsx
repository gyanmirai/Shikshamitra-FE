'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { yearApi } from 'src/redux/year/yearApi';
import { boardApi } from 'src/redux/board/boardApi';
import { isHrWorkspace } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicSetupApi } from 'src/redux/academic-setup/api';
import { hostTenantPath } from 'src/constants/host-tenant-menu';
import { userScopeApi } from 'src/redux/userScope/userScopeApi';
import { isLibraryYearWorkspace } from 'src/constants/library-menus';
import { isFinancePolicyWorkspace } from 'src/constants/finance-menu';
import { isSessionRecoveryInProgress } from 'src/redux/auth/session-recovery';
import { academicPaths, academicSetupViewPermissions } from 'src/constants/academic-menu';
import { hidesAcademicContext } from 'src/layouts/components/global-academic-search/visibility';
import { getAcademicConfigurationSetting } from 'src/screens/academic/setup/academic-setup-model';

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
  const canReadSetup = useSelector(({ auth }: RootState) =>
    auth.loading
      ? Boolean(auth.currentRequestId && !auth.user)
      : hasGrantedPermission(auth.permissions, academicSetupViewPermissions)
  );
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
    <AcademicSubscriptions
      key={`${tenantId}:${userId}`}
      userId={userId}
      tenantId={tenantId}
      canReadSetup={canReadSetup}
    />
  );
}

const refresh = { refetchOnMountOrArgChange: true };

function AcademicSubscriptions({
  userId,
  tenantId,
  canReadSetup,
}: {
  userId: string;
  tenantId: string;
  canReadSetup: boolean;
}) {
  const path = usePathname().replace(/\/+$/, '');
  const yearsOnly = isLibraryYearWorkspace(path);
  const ordinaryAcademic =
    path.startsWith('/academic/') &&
    path !== academicPaths.setup &&
    !path.startsWith(`${academicPaths.setup}/`) &&
    !getAcademicConfigurationSetting(path);
  academicSetupApi.endpoints.academicSetupVisitStatus.useQuerySubscription(`${tenantId}:${userId}`, {
    skip: !ordinaryAcademic || !canReadSetup,
    refetchOnMountOrArgChange: 60,
  });
  yearApi.endpoints.getYear.useQuerySubscription(undefined, refresh);
  boardApi.endpoints.getBoards.useQuerySubscription(undefined, { ...refresh, skip: yearsOnly });
  userScopeApi.endpoints.getUserScopeHierarchy.useQuerySubscription(
    { userId, cacheTenantId: tenantId, ...(yearsOnly && { yearsOnly: true }) },
    refresh
  );
  return null;
}
