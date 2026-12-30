import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentDashboardScope } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useMemo } from 'react';
import { fNumber } from 'src/utils/format-number';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Stack, Button, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { dashboardLiveQueryOptions } from 'src/redux/student/dashboard/student-dashboard-cache';
import { useGetStudentModuleDashboardClassStrengthQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

import { AdminDashboardPanel, DashboardWorkspaceLink } from './admin-dashboard-panel';

const countCell = (value: unknown) =>
  typeof value !== 'number' ? (
    <Box component="span" aria-label="Unavailable">
      —
    </Box>
  ) : (
    fNumber(value)
  );

const classColumns: IColumn[] = [
  {
    id: 'className',
    label: 'Class',
    rowHeader: true,
    minWidth: 105,
  },
  { id: 'boys', label: 'Boys', align: 'right', render: countCell },
  { id: 'girls', label: 'Girls', align: 'right', render: countCell },
  { id: 'notRecorded', label: 'Not recorded', align: 'right', render: countCell },
  {
    id: 'totalStudents',
    label: 'Total students',
    align: 'right',
    render: (value, row) => (
      <Stack>
        <Typography variant="subtitle2">{fNumber(value)}</Typography>
        {row.otherRecorded > 0 && (
          <Typography variant="caption" color="text.secondary">
            Includes {fNumber(row.otherRecorded)} other
          </Typography>
        )}
      </Stack>
    ),
  },
];

const countColumns = classColumns.map((column) => ({
  ...column,
  isSort: false,
  isFilter: false,
}));

export function AdminDashboardClasses({
  identityKey,
  academicYearId,
  scope,
  directoryHref,
  principal = false,
  compact = false,
  activeStudents,
}: {
  identityKey: string;
  academicYearId: string;
  scope: StudentDashboardScope;
  directoryHref: string;
  principal?: boolean;
  compact?: boolean;
  activeStudents?: number;
}) {
  const query = useGetStudentModuleDashboardClassStrengthQuery(
    { identityKey, academicYearId, ...scope },
    dashboardLiveQueryOptions
  );
  const data = query.isError ? undefined : query.currentData;
  const columns = useMemo<IColumn[]>(
    () => [
      ...countColumns.map<IColumn>((column) => {
        if (!principal || column.id !== 'totalStudents') return column;
        return {
          ...column,
          render: (value, row) => {
            const total = <Typography variant="subtitle2">{fNumber(value)}</Typography>;
            return row.otherRecorded > 0 ? (
              <CustomTooltip
                describeChild
                title={`Includes ${fNumber(row.otherRecorded)} with another recorded gender`}
              >
                {total}
              </CustomTooltip>
            ) : (
              total
            );
          },
        };
      }),
      {
        id: 'action',
        label: 'Action',
        minWidth: 76,
        width: 76,
        sticky: true,
        stickyPosition: 'right',
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        render: (_value, row) => {
          if (!row.standardId) return null;

          const [pathname, search] = directoryHref.split('?');
          const params = new URLSearchParams(search);
          if (params.get('class') !== row.standardId) params.delete('division');
          params.set('class', row.standardId);

          return (
            <AdaptiveThreeDotsActions
              directActionLimit={3}
              sx={{ justifyContent: 'flex-end' }}
              actions={[
                {
                  id: 'view-students',
                  label: 'View students',
                  ariaLabel: `View students in ${row.className}`,
                  icon: principal ? 'mdi:arrow-right' : 'mdi:account-group-outline',
                  href: `${pathname}?${params}`,
                },
              ]}
            />
          );
        },
      },
    ],
    [directoryHref, principal]
  );

  return (
    <AdminDashboardPanel
      title="Class-wise strength"
      icon="mdi:account-group-outline"
      action={
        principal && (
          <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap">
            {activeStudents != null && (
              <Typography variant="subtitle2">{fNumber(activeStudents)} active students</Typography>
            )}
            <DashboardWorkspaceLink
              href={directoryHref}
              label="Student list"
              icon="mdi:format-list-bulleted"
              text="Student list"
            />
          </Stack>
        )
      }
    >
      <CustomizableTable
        variant={compact ? 'compact' : 'embedded'}
        tableId="student-dashboard-class-strength"
        tableTitle="Class-wise strength"
        columns={columns}
        data={data?.items ?? []}
        getRowKey={(row) => row.standardId ?? 'unassigned'}
        isLoading={!query.currentData && !query.isError}
        isRefreshing={Boolean(query.currentData && query.isFetching)}
        isShowedDense={false}
        isSearch={false}
        isFilter={false}
        isPagination={false}
        showToolbar={false}
        showCheckbox={false}
        noDataText="No active class placements match this scope."
        errorContent={
          query.isError ? (
            <Stack alignItems="center" spacing={0.5}>
              <Typography variant="body2">Class strength could not be loaded.</Typography>
              <Button size="small" onClick={query.refetch}>
                Retry
              </Button>
            </Stack>
          ) : undefined
        }
        wrapperProps={{ sx: { boxShadow: 'none' } }}
        tableContainerProps={{
          sx: {
            overflowX: 'auto',
            ...(compact && data?.items.length
              ? {
                  flex: '0 0 auto',
                  height: 'auto',
                  maxHeight: Math.min(320, (data.items.length + 1) * 48),
                }
              : {}),
          },
        }}
      />
    </AdminDashboardPanel>
  );
}
