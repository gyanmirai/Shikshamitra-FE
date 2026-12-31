import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';

import { yearApi } from 'src/redux/year/yearApi';
import { userScopeApi } from 'src/redux/userScope/userScopeApi';
import { findCurrentAcademicYear } from 'src/utils/academic-year';
import { getScopedAcademicYears } from 'src/utils/academicHierarchyUtils';

// Direct HR entry already reads both lists. Use the header's default on the
// first render when those reads have finished before the protected page mounts.
export function selectRegisterYearId(state: RootState): string | undefined {
  const { currentYear, academicYearReady } = state.globalState;
  if (currentYear?.id || academicYearReady) return currentYear?.id;

  const { user, sessionContext, permissionsInitialized, isAuthenticated, loading } = state.auth;
  if (
    loading ||
    !permissionsInitialized ||
    !isAuthenticated ||
    sessionContext?.accountMode !== 'tenant' ||
    !sessionContext.setupCompleted ||
    !user?.sub ||
    !user.tenantid ||
    user.tenantid !== sessionContext.tenantId
  )
    return undefined;

  const years = yearApi.endpoints.getYear.select(undefined)(state);
  const scope = userScopeApi.endpoints.getUserScopeHierarchy.select({
    userId: user.sub,
    cacheTenantId: user.tenantid,
    yearsOnly: true,
  })(state);
  if (!years.isSuccess || !scope.isSuccess || scope.data?.userId !== user.sub) return undefined;

  const items = (years.data as { items?: AcademicYear[] } | undefined)?.items;
  const year = findCurrentAcademicYear(items);
  return year ? getScopedAcademicYears([year], scope.data)[0]?.id : undefined;
}
