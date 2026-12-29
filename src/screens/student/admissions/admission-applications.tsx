'use client';

import type { RootState, AppDispatch } from 'src/redux/store';
import type { AdmissionApplicationStatus } from 'src/redux/student/admissions/admission-applications-api';

import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Box, Stack, Button } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { usePendingNavigation } from 'src/hooks/use-pending-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { academicClassFilterInput } from 'src/utils/student-academic-filter-query';
import { useGetAdmissionApplicationsQuery } from 'src/redux/student/admissions/admission-applications-api';

import { ADMISSION_PAGE_SIZES } from './admission-page-sizes';
import { AdmissionQueryError } from './admission-query-error';
import { formatAdmissionReference } from './admission-reference';
import { getAdmissionApplicationStatusLabel } from './application-status';
import AdmissionApplicationDetailScreen from './admission-application-detail';
import { serializeQueueColumnFilters } from './admission-queue-column-filters';
import AdmissionDirectRegistrationDialog from './admission-direct-registration-dialog';
import { ADMISSION_APPLICATION_PERMISSIONS } from './admission-application-permissions';
import { getApplicationWorkspaceUrl } from './application-detail/application-return-url';
import { preloadAdmissionApplication } from './application-detail/preload-admission-application';
import { buildAdmissionApplicationsColumns } from './applications/admission-applications-columns';
import {
  AdmissionAcademicFilters,
  useAdmissionAcademicFilters,
} from './admission-academic-filters';
import {
  admissionApplicationsUrl,
  readAdmissionApplicationsState,
} from './applications/admission-applications-state';

export default function AdmissionApplicationsScreen() {
  const academic = useAdmissionAcademicFilters();
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { pendingKey, isPending, navigate } = usePendingNavigation(router.push);
  const params = useSearchParams();
  const activeApplications = params.get('dashboard') === 'active-applications';
  const pendingDecisions = params.get('dashboard') === 'admission-decisions';
  const dashboardActivity = params.get('dashboardActivity') || undefined;
  const applicationId = params.get('application');
  const [retainedApplicationId, setRetainedApplicationId] = useState(applicationId);
  const drawerApplicationId = applicationId ?? retainedApplicationId;
  const state = readAdmissionApplicationsState(params);
  const permissions = useSelector((value: RootState) => value.auth.permissions);
  const canView = hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.view);
  // The backend Start capability aliases Applications.Add; keep that exact permission boundary.
  const canStart = hasGrantedPermission(permissions, ADMISSION_APPLICATION_PERMISSIONS.manage);
  useEffect(() => {
    if (!canView || applicationId) setRetainedApplicationId(canView ? applicationId : null);
  }, [applicationId, canView]);
  const registration = useBoolean();
  const queryString = params.toString();
  const returnTo = admissionApplicationsUrl(
    pathname,
    new URLSearchParams(queryString),
    { application: undefined },
    false
  );
  const update = useCallback(
    (changes: Record<string, string | undefined>, resetPage = true) => {
      if (isPending) return;
      const url = admissionApplicationsUrl(
        pathname,
        new URLSearchParams(queryString),
        changes,
        resetPage
      );
      const currentUrl = queryString ? `${pathname}?${queryString}` : pathname;
      if (url !== currentUrl) router.replace(url, { scroll: false });
    },
    [pathname, queryString, router, isPending]
  );
  const previousYear = useRef(academic.academicYearId);
  const [scopeLoading, setScopeLoading] = useState(true);
  const yearChanging = previousYear.current !== academic.academicYearId;
  const skip =
    scopeLoading ||
    yearChanging ||
    !canView ||
    !academic.academicYearId ||
    (!academic.dashboardScope && (!academic.boardId || !academic.mediumId));
  const listQuery = useGetAdmissionApplicationsQuery(
    {
      academicYearId: academic.academicYearId,
      boardId: academic.boardId || undefined,
      mediumId: academic.mediumId || undefined,
      ...academicClassFilterInput(academic.standardId),
      status: state.status as AdmissionApplicationStatus | undefined,
      decisionWorkspaceOnly: !activeApplications && !dashboardActivity,
      dashboardActivity,
      activityFrom: dashboardActivity ? params.get('activityFrom') || undefined : undefined,
      activityTo: dashboardActivity ? params.get('activityTo') || undefined : undefined,
      activeOnly: activeApplications || undefined,
      pendingDecisionOnly: pendingDecisions || undefined,
      divisionId: academic.dashboardScope ? params.get('division') || undefined : undefined,
      maxResultCount: state.rowsPerPage,
      skipCount: state.page * state.rowsPerPage,
      columnFilters: serializeQueueColumnFilters(state.filters, 'applications') || undefined,
      search: state.search || undefined,
      sorting: state.sorts[0] ? `${state.sorts[0].column} ${state.sorts[0].direction}` : undefined,
    },
    { skip, refetchOnMountOrArgChange: true }
  );
  const data = listQuery.currentData;
  const applicationUrl = useCallback(
    (id: string) => getApplicationWorkspaceUrl(id, returnTo, true),
    [returnTo]
  );
  const openApplication = useCallback(
    (id: string) => {
      if (canView && !isPending && navigate(id, applicationUrl(id), { scroll: false })) {
        preloadAdmissionApplication(dispatch, id);
      }
    },
    [applicationUrl, canView, dispatch, isPending, navigate]
  );
  const columns = useMemo(
    () => buildAdmissionApplicationsColumns({ applicationUrl, onOpen: openApplication }),
    [applicationUrl, openApplication]
  );

  useEffect(() => {
    if (!canView || applicationId) return;
    if (previousYear.current !== academic.academicYearId) {
      previousYear.current = academic.academicYearId;
      update({ board: undefined, medium: undefined, class: undefined });
      return;
    }
    if (
      data &&
      !listQuery.isFetching &&
      state.page > 0 &&
      state.page * state.rowsPerPage >= data.totalCount
    ) {
      update({ page: String(Math.max(1, Math.ceil(data.totalCount / state.rowsPerPage))) }, false);
      return;
    }
    // Old bookmarks must not retain hidden filters removed from this workspace.
    update({}, false);
  }, [
    academic.academicYearId,
    applicationId,
    canView,
    data,
    listQuery.isFetching,
    state.page,
    state.rowsPerPage,
    update,
  ]);

  const emptyState = !academic.academicYearId
    ? 'Select an Academic Year to View Applications'
    : !academic.dashboardScope && (!academic.boardId || !academic.mediumId)
      ? 'Select a Board and Medium to View Applications'
      : state.search || state.filters.length || state.status !== undefined
        ? 'No Applications Match the Selected Search or Filters'
        : academic.standardId
          ? 'No Applications Match the Selected Classes'
          : activeApplications
            ? 'No Active Applications Match This Scope'
            : pendingDecisions
              ? 'No Admission Decisions Are Pending in This Scope'
              : 'No Applications Have Reached the Admission Decision Phase Yet';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: 1,
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        heading="Applications"
        description={
          activeApplications
            ? 'Review active applications in the selected dashboard scope.'
            : 'Review admission decisions and finalize approved admissions. Earlier admission work continues in Pipeline.'
        }
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Applications' },
        ]}
        slotProps={{
          action: { alignSelf: { xs: 'flex-end', md: 'center' }, maxWidth: '100%' },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
      />
      {!canView ? (
        <StudentFeedback notificationKey="STU-0021" presentation="persistent" severity="warning">
          Application viewing permission is required to access Applications.
        </StudentFeedback>
      ) : (
        <>
          <AdmissionAcademicFilters
            onLoadingChange={setScopeLoading}
            boardId={academic.boardId}
            mediumId={academic.mediumId}
            standardId={academic.standardId}
            onClear={academic.clear}
            onChange={academic.update}
            filterAction={
              canView && canStart ? (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon="mdi:account-arrow-right-outline" />}
                  disabled={!academic.academicYearId}
                  onClick={registration.onTrue}
                >
                  Start Special Registration
                </Button>
              ) : undefined
            }
          />
          {listQuery.isError && !skip && Boolean(data?.items.length) && (
            <AdmissionQueryError onRetry={() => listQuery.refetch()} />
          )}
          <Box
            sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', position: 'relative' }}
          >
            <CustomizableTable
              tableId="admission-applications"
              tableTitle="Admission Applications"
              exportLabel="Export"
              wrapperProps={{ sx: { height: 1, flex: 1, minHeight: 0, minWidth: 0 } }}
              tableContainerProps={{ sx: { height: 1 } }}
              columns={columns}
              data={skip ? [] : (data?.items ?? [])}
              getRowAction={(row) => ({
                label: `Open ${formatAdmissionReference(row.applicationNumber)} for ${row.applicantName || 'applicant'}`,
                onClick: () => openApplication(row.id),
                disabled: isPending,
              })}
              rowProps={(row) => ({
                'aria-busy': pendingKey === row.id || undefined,
                onClick: (event) => {
                  const selection = window.getSelection();
                  if (
                    selection &&
                    !selection.isCollapsed &&
                    event.currentTarget.contains(selection.anchorNode)
                  ) {
                    event.preventDefault();
                  }
                },
              })}
              isLoading={
                scopeLoading ||
                yearChanging ||
                (!skip &&
                  !listQuery.isError &&
                  (listQuery.isLoading || (listQuery.isFetching && !data)))
              }
              refreshIndicator="none"
              isRefreshing={!applicationId && !skip && listQuery.isFetching && Boolean(data)}
              onClearCriteria={() =>
                update({ search: undefined, filters: undefined, status: undefined })
              }
              serverSideFilter
              filters={[
                ...state.filters,
                ...(state.status !== undefined
                  ? [
                      {
                        column: 'status',
                        type: 'equals',
                        value: state.status,
                        valueType: 'enum',
                        label: 'Status',
                        displayValue: getAdmissionApplicationStatusLabel(state.status),
                      },
                    ]
                  : []),
              ]}
              onServerFilter={(filters) =>
                update({
                  filters: serializeQueueColumnFilters(filters, 'applications', false) || undefined,
                  status: filters.find((filter) => filter.column === 'status')?.value?.toString(),
                })
              }
              serverSidePagination
              serverSideSearch
              serverSideSort
              serverSideSortMode="single"
              totalCount={skip ? 0 : (data?.totalCount ?? 0)}
              searchTerm={state.search}
              sorts={state.sorts}
              page={state.page}
              rowsPerPage={state.rowsPerPage}
              defaultRowsPerPage={25}
              rowsPerPageOptions={ADMISSION_PAGE_SIZES}
              onServerSearch={(search) => update({ search: search || undefined })}
              onServerSort={(_, sorts) =>
                update({ sort: sorts[0]?.column, direction: sorts[0]?.direction })
              }
              onServerPagination={(page, size) =>
                update({ page: String(page), size: String(size) }, size !== state.rowsPerPage)
              }
              searchFieldProps={{
                placeholder: 'Search Applicant, Application or Contact',
                inputProps: { 'aria-label': 'Search Applications' },
              }}
              errorContent={
                listQuery.isError && !skip && !data?.items.length ? (
                  <AdmissionQueryError
                    onRetry={() => {
                      listQuery.refetch();
                    }}
                  />
                ) : undefined
              }
              noDataText={
                <Stack spacing={1} alignItems="center">
                  <Box>{emptyState}</Box>
                  {state.search ? (
                    <Button size="small" onClick={() => update({ search: undefined })}>
                      Clear Search
                    </Button>
                  ) : state.filters.length || state.status !== undefined ? (
                    <Button
                      size="small"
                      onClick={() => update({ filters: undefined, status: undefined })}
                    >
                      Clear Filters
                    </Button>
                  ) : academic.standardId ? (
                    <Button size="small" onClick={academic.clear}>
                      Clear Class Filter
                    </Button>
                  ) : null}
                </Stack>
              }
            />
          </Box>
        </>
      )}
      {canView && canStart && academic.academicYearId && (
        <AdmissionDirectRegistrationDialog
          key={academic.academicYearId}
          academicYearId={academic.academicYearId}
          open={registration.value}
          onClose={registration.onFalse}
        />
      )}
      {canView && drawerApplicationId && (
        <AdmissionApplicationDetailScreen
          key={drawerApplicationId}
          applicationId={drawerApplicationId}
          presentation="drawer"
          drawerOpen={Boolean(applicationId)}
          returnTo={returnTo}
          onDrawerExited={() => {
            if (!applicationId) setRetainedApplicationId(null);
          }}
          onClose={() => {
            setRetainedApplicationId(null);
            router.replace(returnTo, { scroll: false });
          }}
        />
      )}
    </Box>
  );
}
