import type { RootState } from 'src/redux/store';

import { Suspense } from 'react';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { hrPermissions } from 'src/constants/hr-menus';
import { useResponsive } from 'src/hooks/use-responsive';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentPermissions } from 'src/constants/student-menu';

import { PeopleSearch } from './people-search';

export function GlobalPeopleSearch() {
  const { data, status } = useSession();
  const profile = (data as { profile?: { sub?: string; tenantid?: string } } | null)?.profile;
  const { user, sessionContext, permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const compact = !useResponsive('up', 'lg');

  if (
    loading ||
    !permissionsInitialized ||
    status !== 'authenticated' ||
    sessionContext?.accountMode !== 'tenant' ||
    !profile?.sub ||
    !profile.tenantid ||
    sessionContext.tenantId !== profile.tenantid ||
    user?.sub !== profile.sub
  )
    return null;

  const canSeeStudents =
    hasGrantedPermission(permissions, studentPermissions.root) &&
    hasGrantedPermission(permissions, studentPermissions.records.studentList);
  const canSeeStaff =
    hasGrantedPermission(permissions, hrPermissions.root) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`);
  if (!canSeeStudents && !canSeeStaff) return null;

  const owner = `${profile.tenantid}:${profile.sub}`;
  return (
    <Suspense fallback={null}>
      <PeopleSearch
        key={`${owner}:${canSeeStudents}:${canSeeStaff}`}
        owner={owner}
        canSeeStudents={canSeeStudents}
        canSeeStaff={canSeeStaff}
        compact={compact}
        academicYearId={academicYearId}
      />
    </Suspense>
  );
}
