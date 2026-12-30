import type { RootState } from 'src/redux/store';
import type { Board, Medium, AcademicYear } from 'src/types/school';

import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { isHrWorkspace } from 'src/constants/hr-menus';
import { financePaths, isFinancePolicyWorkspace } from 'src/constants/finance-menu';
import { useGetYearQuery } from 'src/redux/year/yearApi';
import { studentPaths } from 'src/constants/student-menu';
import { isLibraryYearWorkspace } from 'src/constants/library-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetAttendanceYearsQuery } from 'src/redux/transport/attendance-api';
import { useGetUserScopeHierarchyQuery } from 'src/redux/userScope/userScopeApi';
import { transportPaths, transportAttendancePermissions } from 'src/constants/transport-menu';
import { useStaffSessionOwner } from 'src/screens/hr/staff-self-service/use-staff-session-owner';
import {
  getScopedAcademicData,
  getScopedAcademicYears,
  getGlobalAcademicSearchOptions,
} from 'src/utils/academicHierarchyUtils';

import { getStudentAcademicYears } from './student-academic-years';

import type { GlobalAcademicSearchOption } from './types';

type AcademicSession = {
  accessToken?: string;
  profile?: { sub?: string; tenantId?: string; tenantid?: string; tenant?: string };
};

export function useAcademicOptions(refreshOnMount: boolean | 'header' = true) {
  const { data } = useSession();
  const owner = useStaffSessionOwner();
  const session = data as AcademicSession | null;
  const pathname = usePathname();
  const isHr = isHrWorkspace(pathname);
  const usesYearScopeOnly =
    isHr || isFinancePolicyWorkspace(pathname) || isLibraryYearWorkspace(pathname);
  const normalizedPath = pathname.replace(/\/+$/, '');
  const isFullFinanceEntry =
    normalizedPath === financePaths.invoiceReceipt ||
    normalizedPath === financePaths.fees.adjustments ||
    normalizedPath === financePaths.concession;
  const sharedRefresh = refreshOnMount === 'header' && Boolean(session?.profile?.tenantid);
  const refetchContext =
    refreshOnMount && (usesYearScopeOnly || isFullFinanceEntry ? 30 : !sharedRefresh);
  const isStudentModule = pathname === '/student' || pathname.startsWith('/student/');
  const isCommunicationModule =
    pathname === '/communication' || pathname.startsWith('/communication/');
  const isTransportModule = pathname === '/transport' || pathname.startsWith('/transport/');
  const isAttendance = pathname.replace(/\/+$/, '') === transportPaths.attendance;
  const canViewAttendance = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportAttendancePermissions.view)
  );
  const isStudentSetupGuide = pathname.replace(/\/+$/, '') === studentPaths.setupGuide;
  const isYearOnly =
    !isStudentSetupGuide &&
    (isCommunicationModule ||
      isTransportModule ||
      ['/dashboard', '/finance', '/library', '/calendar', '/hr', '/student'].some((route) =>
        pathname.startsWith(route)
      ));
  const { data: years, isLoading: isYearLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetYearQuery,
    options: { skip: !session?.accessToken, refetchOnMountOrArgChange: refetchContext },
  }) as { data?: { items: AcademicYear[] }; isLoading: boolean };
  const { data: boardData, isLoading: isBoardLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: usesYearScopeOnly || !session?.accessToken, refetchOnMountOrArgChange: refetchContext },
  }) as { data?: { items: Board[] }; isLoading: boolean };
  const {
    currentData: scopeData,
    isLoading: isScopeLoading,
    isError: isScopeError,
  } = useGetUserScopeHierarchyQuery(
    {
      userId: session?.profile?.sub ?? '',
      ...(usesYearScopeOnly && { yearsOnly: true }),
      cacheTenantId:
        session?.profile?.tenantId || session?.profile?.tenantid || session?.profile?.tenant,
    },
    {
      skip: !session?.profile?.sub || !session?.accessToken,
      refetchOnMountOrArgChange: refetchContext,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const attendanceYearQuery = useGetAttendanceYearsQuery(owner ?? '', {
    skip: !isAttendance || !canViewAttendance || !owner || !session?.accessToken || isYearLoading,
    refetchOnMountOrArgChange: Boolean(refreshOnMount),
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const attendanceYears =
    isAttendance && !attendanceYearQuery.isError ? attendanceYearQuery.currentData : undefined;
  const accessControl =
    !isScopeError && scopeData?.userId === session?.profile?.sub ? scopeData : undefined;

  // Keep the merged hierarchy stable so selection-normalization effects only run on data changes.
  const allData = useMemo(
    () =>
      (years?.items ?? []).map((year) => ({
        ...year,
        boards: usesYearScopeOnly ? [] : boardData?.items.filter((board) => board.academicYearId === year.id) ?? [],
      })),
    [boardData?.items, usesYearScopeOnly, years?.items]
  );
  // Scope pruning traverses the hierarchy; cache it until the hierarchy or access changes.
  const scopedData = useMemo(
    () => getScopedAcademicData(allData, accessControl),
    [accessControl, allData]
  );
  // Stable year objects prevent normalization from repeatedly replacing the Redux selection.
  const scopedYears = useMemo(() => {
    if (isAttendance) {
      // The attendance endpoint owns year eligibility for crew and office staff.
      // Existing academic scope supplies board/medium choices within those years only.
      return (attendanceYears ?? []).map(
        (year) => scopedData.find((item) => item.id === year.id) ?? { ...year, boards: [] }
      );
    }
    return isStudentModule
      ? getStudentAcademicYears(allData, accessControl)
      : getScopedAcademicYears(allData, accessControl);
  }, [accessControl, allData, scopedData, attendanceYears, isAttendance, isStudentModule]);
  // Options share the scoped object identities consumed by the normalization effect.
  const options = useMemo<GlobalAcademicSearchOption[]>(
    () => getGlobalAcademicSearchOptions(isAttendance ? scopedYears : scopedData),
    [isAttendance, scopedData, scopedYears]
  );
  // Keep year-option identities stable for the default-selection effect.
  const yearOptions = useMemo<GlobalAcademicSearchOption[]>(
    () =>
      scopedYears.map((year) => ({
        label: year.name,
        value: year.id,
        academicYear: year,
        board: {} as Board,
        medium: {} as Medium,
      })),
    [scopedYears]
  );

  return {
    accessToken: session?.accessToken,
    recoveryOwner: session?.profile,
    scopeResolved: Boolean(accessControl),
    years,
    boardData,
    isLoading:
      isYearLoading ||
      (!usesYearScopeOnly && isBoardLoading) ||
      isScopeLoading ||
      (isAttendance && attendanceYearQuery.isFetching && !attendanceYearQuery.currentData),
    isStudentModule,
    isCommunicationModule,
    isTransportModule,
    isAttendance,
    attendanceYearMessage: isAttendance
      ? attendanceYearQuery.isError
        ? 'Attendance years could not be loaded. Refresh to try again.'
        : 'No attendance year is available. Check your assignment with the transport office.'
      : undefined,
    isYearOnly,
    usesYearScopeOnly,
    scopedYears,
    options,
    yearOptions,
  };
}
