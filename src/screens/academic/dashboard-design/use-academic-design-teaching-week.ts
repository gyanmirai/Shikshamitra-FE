import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicAttentionScope } from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { useState } from 'react';
import { hasBuiltInAdminPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import { useGetAcademicTeachingWeekQuery } from 'src/redux/academicAPI/academicTeachingWeekApi';

export function useAcademicDesignTeachingWeek({ scope, role, enabled, permissions }: {
  scope: AcademicAttentionScope;
  role?: string;
  enabled: boolean;
  permissions: GrantedPermission[];
}) {
  const { accessKey, academicYearId, boardId, educationMediumId, standardId, divisionId } = scope;
  const scopeKey = JSON.stringify([accessKey, academicYearId, boardId, educationMediumId, standardId, divisionId]);
  const [selection, setSelection] = useState<{ scopeKey: string; weekOf: string }>();
  const weekOf = selection?.scopeKey === scopeKey ? selection.weekOf : undefined;
  const visible = enabled && Boolean(role) && role !== 'parent' && role !== 'student' &&
    hasBuiltInAdminPermission(permissions, `${academicPermissions.curriculum.lessonPlan}.View`);
  const query = useGetAcademicTeachingWeekQuery({ ...scope, weekOf }, {
    skip: !visible, refetchOnMountOrArgChange: 60,
  });
  return {
    visible,
    scopeKey,
    data: visible ? query.currentData : undefined,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    selectWeek: (date: string) => setSelection({ scopeKey, weekOf: date }),
  };
}
