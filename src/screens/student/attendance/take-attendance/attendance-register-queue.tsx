'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { Label } from 'src/components/label';
import { formatStr } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import { Box, Paper, Button } from '@mui/material';
import { formatDateOnly } from 'src/utils/date-only';
import { studentPaths } from 'src/constants/student-menu';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { readDashboardAcademicScope } from 'src/utils/student-dashboard-drilldown';
import { dashboardIdentityKey } from 'src/screens/student/dashboard/dashboard-access';
import StudentDirectoryFilterFields from 'src/screens/student/records/student-directory-filter-fields';
import { useGetStudentModuleDashboardFiltersQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';
import { useGetAttendanceRegisterQueueQuery } from 'src/redux/student/take-attendance/attendance-register-queue-api';

const statusLabels = {
  missing: 'Not started',
  draft: 'Draft',
  review: 'Needs review',
  submitted: 'Submitted',
};

const queueViews = {
  all: {
    heading: 'Attendance registers',
    breadcrumb: 'Registers',
    description: 'View expected registers by class and division.',
    empty: 'No registers in the selected scope.',
  },
  missing: {
    heading: 'Attendance registers not started',
    breadcrumb: 'Registers not started',
    description: 'Open an expected class and division register that has not been started.',
    empty: 'No registers waiting to be started in the selected scope.',
  },
  pending: {
    heading: 'Pending attendance registers',
    breadcrumb: 'Pending registers',
    description:
      'Open an expected class and division register that has not been submitted, or needs review.',
    empty: 'No pending registers in the selected scope.',
  },
};

const adminQueueViews = {
  'admin-all': queueViews.all,
  'not-submitted': {
    heading: 'Attendance registers not submitted',
    breadcrumb: 'Registers not submitted',
    description: 'Expected registers awaiting submission.',
    empty: 'No registers waiting for submission.',
  },
  review: {
    heading: 'Attendance registers needing review',
    breadcrumb: 'Registers needing review',
    description: 'Submitted registers awaiting review.',
    empty: 'No registers awaiting review.',
  },
  submitted: {
    heading: 'Submitted attendance registers',
    breadcrumb: 'Submitted registers',
    description: 'Registers already submitted.',
    empty: 'No submitted registers.',
  },
  draft: {
    heading: 'Draft attendance registers',
    breadcrumb: 'Draft registers',
    description: 'Registers saved as drafts.',
    empty: 'No draft registers.',
  },
};

export default function AttendanceRegisterQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const profile = session && 'profile' in session ? session.profile : undefined;
  const identityKey = dashboardIdentityKey(profile, permissions);
  const scope = readDashboardAcademicScope(params);
  const academicYearId = scope.academicYearId || currentYear?.id || '';
  const requestedStatus = params.get('status');
  const workspace = params.get('workspace') === 'staff' ? 'staff' as const : undefined;
  const availableViews = { ...queueViews, ...adminQueueViews };
  const status =
    requestedStatus && Object.prototype.hasOwnProperty.call(availableViews, requestedStatus)
      ? (requestedStatus as keyof typeof availableViews)
      : undefined;
  const view = availableViews[status ?? 'pending'];
  const date = params.get('date') || undefined;
  const emptyMessage = date
    ? `No matching registers on ${formatDateOnly(date, formatStr.split.date)} in the selected scope.`
    : view.empty;
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0;
  const requestedSize = Number(params.get('size'));
  const size = [10, 25, 50, 100].includes(requestedSize) ? requestedSize : 25;
  const filters = useGetStudentModuleDashboardFiltersQuery(
    { academicYearId, identityKey, ...(workspace ? { workspace } : {}) },
    { skip: !academicYearId || !identityKey, refetchOnMountOrArgChange: true }
  );
  const query = useGetAttendanceRegisterQueueQuery(
    {
      ...scope,
      identityKey,
      academicYearId,
      ...(workspace ? { workspace } : {}),
      status,
      date,
      skipCount: page * size,
      maxResultCount: size,
    },
    {
      skip: !academicYearId || !identityKey,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key)
    );
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const data = query.isError ? undefined : query.currentData;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1 }}>
      <CustomBreadcrumbs
        heading={view.heading}
        description={view.description}
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Attendance', href: studentPaths.attendance.root },
          { name: view.breadcrumb },
        ]}
      />
      <Paper variant="outlined" sx={{ p: 1 }}>
        <StudentDirectoryFilterFields
          values={{
            board: scope.boardId || '',
            medium: scope.mediumId || '',
            class: scope.standardId || '',
            division: scope.divisionId || '',
          }}
          options={
            !filters.isError && filters.currentData
              ? { ...filters.currentData, academicYears: [] }
              : undefined
          }
          isLoading={filters.isFetching}
          disabled={!academicYearId || filters.isError}
          onChange={(changes) => update({ ...changes, page: undefined })}
        />
      </Paper>
      {!academicYearId && (
        <StudentFeedback notificationKey="STU-0642" presentation="inline" severity="info">
          {status === 'all'
            ? 'Select an academic year to view registers.'
            : 'Select an academic year to view pending registers.'}
        </StudentFeedback>
      )}
      {filters.isError && (
        <StudentFeedback
          notificationKey="STU-0643"
          presentation="toast"
          severity="error"
          toastAction={<Button onClick={() => filters.refetch()}>Retry</Button>}
        >
          Academic filters could not be loaded.
        </StudentFeedback>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}>
        <CustomizableTable
          tableId="student-attendance-pending-registers"
          tableTitle={view.heading}
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          columns={[
            { id: 'className', label: 'Class', isSort: false, isFilter: false },
            { id: 'divisionName', label: 'Division', isSort: false, isFilter: false },
            {
              id: 'date',
              label: 'Date',
              isSort: false,
              isFilter: false,
              render: (value) => formatDateOnly(value, formatStr.split.date),
            },
            {
              id: 'status',
              label: 'Register status',
              isSort: false,
              isFilter: false,
              render: (value: keyof typeof statusLabels) => (
                <Label
                  color={
                    value === 'review' ? 'warning' : value === 'submitted' ? 'success' : 'info'
                  }
                >
                  {statusLabels[value]}
                </Label>
              ),
            },
            {
              id: 'actions',
              label: 'Actions',
              isSort: false,
              isFilter: false,
              align: 'right',
              excludeFromExport: true,
              render: (_value, row) =>
                row.href ? (
                  <Button component={RouterLink} href={row.href}>
                    Open register
                  </Button>
                ) : null,
            },
          ]}
          data={data?.items ?? []}
          totalCount={data?.totalCount ?? 0}
          isLoading={Boolean(academicYearId) && query.isFetching && !data && !query.isError}
          isRefreshing={query.isFetching && Boolean(data)}
          isSearch={false}
          isFilter={false}
          serverSidePagination
          page={page}
          rowsPerPage={size}
          rowsPerPageOptions={[10, 25, 50, 100]}
          onServerPagination={(next, nextSize) =>
            update({ page: String(nextSize === size ? next : 0), size: String(nextSize) })
          }
          noDataText={academicYearId ? emptyMessage : 'Select an academic year.'}
          errorContent={
            query.isError ? (
              <StudentFeedback
                notificationKey="STU-0644"
                presentation="toast"
                severity="error"
                toastAction={<Button onClick={() => query.refetch()}>Retry</Button>}
              >
                {status === 'all'
                  ? 'Attendance registers could not be loaded. Check your access or retry.'
                  : 'Pending registers could not be loaded. Check your access or retry.'}
              </StudentFeedback>
            ) : undefined
          }
        />
      </Box>
    </Box>
  );
}
