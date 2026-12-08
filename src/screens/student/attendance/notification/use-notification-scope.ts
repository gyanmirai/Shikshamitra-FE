import type { RootState } from 'src/redux/store';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';

import { useSelector } from 'react-redux';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { useGetUserScopeHierarchyQuery } from 'src/redux/userScope/userScopeApi';
import { notificationScopeOptions } from 'src/screens/academic/AcademicNotification/notification-scope-options';

export function useStudentNotificationScope(identity: StudentNotificationOwner, schoolScope?: boolean) {
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear) ?? {};
  const refresh = { refetchOnMountOrArgChange: true, refetchOnFocus: true };
  const query = useGetUserScopeHierarchyQuery({
    userId: identity.userCacheKey, cacheTenantId: identity.tenantCacheKey,
    academicYearId: currentYear?.id,
  }, refresh);
  const hierarchy = useGetAcademicHierarchyQuery(currentYear?.id ?? '', { ...refresh, skip: !currentYear?.id });
  const data = query.currentData;
  const options = data && data.userId === identity.userCacheKey
    ? notificationScopeOptions(data, currentYear, {}, {}).filter(({ value }) => value !== 'school')
    : [];
  const mediums: { value: string; label: string; canManage: boolean }[] = [];
  if (data && data.userId === identity.userCacheKey) {
    if (schoolScope ?? data.isAdmin) options.unshift({ value: 'school', label: 'Whole school', scope: {} });
    (hierarchy.currentData?.items ?? []).forEach((board) => {
      const boardOption = notificationScopeOptions(data, currentYear, board, {}).find(({ value }) => value === 'board');
      if (boardOption) options.push({ ...boardOption, value: `board:${board.id}`, label: board.name });
      (board.educationMediums ?? []).forEach((medium) => {
        const label = `${board.name} / ${medium.name}`;
        const mediumScopes = notificationScopeOptions(data, currentYear, board, medium)
          .filter(({ scope }) => scope.mediumId === medium.id);
        if (mediumScopes.length) mediums.push({
          value: medium.id, label, canManage: mediumScopes.some(({ value }) => value === 'medium'),
        });
        options.push(...mediumScopes.map((option) => option.value === 'medium'
          ? { ...option, value: `medium:${medium.id}`, label }
          : { ...option, label: `${label} / ${option.label}` }));
      });
    });
  }

  return {
    options,
    mediums,
    error: query.error ?? hierarchy.error,
    isLoading: (!query.currentData && query.isFetching) || (!hierarchy.currentData && hierarchy.isFetching),
    retry: () => {
      if (query.error) query.refetch();
      if (hierarchy.error) hierarchy.refetch();
    },
  };
}
