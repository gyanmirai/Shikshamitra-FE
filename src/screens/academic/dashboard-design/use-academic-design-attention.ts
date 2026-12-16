import type { GrantedPermission } from 'src/utils/permissions';
import type { AcademicAttentionScope, AcademicAttentionResponse } from 'src/redux/academicAPI/academicDashboardAttentionApi';

import { academicPermissions } from 'src/constants/academic-menu';
import { hasGrantedPermission, hasBuiltInAdminPermission } from 'src/utils/permissions';
import { useGetAcademicDashboardAttentionQuery } from 'src/redux/academicAPI/academicDashboardAttentionApi';

export function getAcademicAttentionSources(permissions: GrantedPermission[]) {
  return {
    uncoveredPeriods: hasGrantedPermission(permissions, `${academicPermissions.timetable.management}.View`),
    missingLessonLogs: hasBuiltInAdminPermission(permissions, `${academicPermissions.curriculum.lessonPlan}.View`),
    overdueLessonPlans: hasGrantedPermission(permissions, `${academicPermissions.curriculum.lessonPlan}.View`),
    marksReview: hasGrantedPermission(permissions, `${academicPermissions.examination.recordMarks}.View`),
  };
}

export type AcademicDesignAttentionState = {
  visible: boolean;
  data?: AcademicAttentionResponse;
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
};

export function useAcademicDesignAttention({ enabled, role, permissions, scope }: {
  enabled: boolean;
  role?: string;
  permissions: GrantedPermission[];
  scope: AcademicAttentionScope;
}): AcademicDesignAttentionState {
  const sources = getAcademicAttentionSources(permissions);
  const visible = enabled && Boolean(role) && role !== 'student' && role !== 'parent' &&
    Object.values(sources).some(Boolean);
  const query = useGetAcademicDashboardAttentionQuery(scope, {
    skip: !visible,
    refetchOnMountOrArgChange: 60,
  });
  return {
    visible,
    data: visible ? query.currentData : undefined,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
}
