import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import { useGetAcademicInsightsQuery } from 'src/redux/academicAPI/academicInsightsApi';

export function useAcademicInsightsContext() {
  const { currentYear, currentBoard, currentMedium } = useSelector((state: RootState) => state.globalState);
  const { user, sessionContext, permissions, permissionsInitialized, initializationVersion } =
    useSelector((state: RootState) => state.auth);
  const accessKey = `${sessionContext?.tenantId ?? ''}:${user?.sub ?? ''}:${initializationVersion}`;
  const academicYearId = currentYear?.id ?? '';
  const boardId = currentBoard?.id ?? '';
  const educationMediumId = currentMedium?.id ?? '';
  const sessionOwner = sessionContext?.tenantId && user?.sub
    ? `${sessionContext.tenantId}:${user.sub}`
    : undefined;
  const contextKey = `${accessKey}:${academicYearId}:${boardId}:${educationMediumId}`;
  const hasContext = Boolean(academicYearId && boardId && educationMediumId);
  const authorized = permissionsInitialized && Boolean(user?.sub && sessionContext?.tenantId) &&
    hasGrantedPermission(permissions, academicPermissions.root) &&
    hasGrantedPermission(permissions, 'Academics.Dashboard.View');
  return {
    contextKey, hasContext, authorized, permissionsInitialized, permissions,
    academicYearId, boardId, educationMediumId, accessKey, sessionOwner,
    contextLabel: [currentYear?.name, currentBoard?.name, currentMedium?.name].filter(Boolean).join(' / '),
  };
}

type AcademicInsightsScope = { standardId?: string; divisionId?: string };
type AcademicInsightsContext = ReturnType<typeof useAcademicInsightsContext>;

export function useAcademicInsightsForContext(
  context: AcademicInsightsContext,
  scope: AcademicInsightsScope = {}
) {
  const {
    contextKey, academicYearId, boardId, educationMediumId, accessKey, sessionOwner,
    hasContext, authorized, permissionsInitialized, permissions, contextLabel,
  } = context;
  const [selection, setSelection] = useState({ contextKey, studentId: '' });
  const studentId = selection.contextKey === contextKey ? selection.studentId : '';
  const standardId = studentId ? undefined : scope.standardId;
  const divisionId = studentId ? undefined : scope.divisionId;
  const query = useGetAcademicInsightsQuery({
    academicYearId, boardId, educationMediumId, accessKey, sessionOwner,
    ...(standardId ? { standardId } : {}),
    ...(divisionId ? { divisionId } : {}),
    ...(studentId ? { studentId } : {}),
  }, {
    skip: !hasContext || !authorized,
    refetchOnMountOrArgChange: 60,
  });
  const data = hasContext && authorized && !query.isError ? query.currentData : undefined;

  return {
    ...query, data, currentData: data,
    hasContext, authorized, permissionsInitialized, permissions, studentId,
    attentionScope: {
      academicYearId, boardId, educationMediumId, accessKey, sessionOwner,
      ...(standardId ? { standardId } : {}), ...(divisionId ? { divisionId } : {}),
    },
    selectStudent: (id: string) => setSelection({ contextKey, studentId: id }),
    contextLabel,
  };
}

export function useAcademicInsights() {
  return useAcademicInsightsForContext(useAcademicInsightsContext());
}
