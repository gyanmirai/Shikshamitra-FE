import type { StudentDashboardAttendanceToday } from 'src/redux/student/dashboard/student-module-dashboard-types';
import type {
  AdminTaskQueue,
  AdminTaskSummary,
  AdminTaskPriority,
  AdminDashboardInput,
  AdminDashboardModule,
  PrincipalAttendanceInsights,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { useGetAdminDashboardTaskRecordsQuery } from 'src/redux/student/dashboard/student-admin-dashboard-api';
import {
  Box,
  List,
  Paper,
  Stack,
  Button,
  Skeleton,
  Typography,
  ListItemButton,
} from '@mui/material';

import { DashboardWorkspaceLink } from './admin-dashboard-panel';
import { principalInsightQueues, PrincipalAttendanceTask } from './principal-phase2-insights';
import {
  includesModule,
  adminTaskPriorities,
  liveDashboardOptions,
  updateDashboardQuery,
} from './admin-phase2-model';
import {
  AdminRecordCount,
  dashboardSafeHref,
  AdminPhase2Records,
  AdminRecordsSearch,
  useDashboardRecordsSearch,
} from './admin-phase2-records';

import type { PrincipalReadState } from './principal-phase2-insights';

const moduleLabels = {
  admissions: 'Admissions',
  onboarding: 'Onboarding',
  records: 'Student records',
  attendance: 'Attendance',
  notification: 'Notifications',
};
const moduleIcon = {
  admissions: 'mdi:account-school-outline',
  onboarding: 'mdi:account-cog-outline',
  records: 'mdi:account-card-outline',
  attendance: 'mdi:calendar-check-outline',
  notification: 'mdi:bell-outline',
};

function TaskDetails({ scope, queue }: { scope: AdminDashboardInput; queue: AdminTaskQueue }) {
  const paging = useDashboardRecordsSearch();
  const query = useGetAdminDashboardTaskRecordsQuery(
    {
      ...scope,
      queue: queue.id,
      search: paging.search || undefined,
      skipCount: paging.page * paging.pageSize,
      maxResultCount: paging.pageSize,
    },
    liveDashboardOptions
  );
  const data = query.isError ? undefined : query.currentData;
  const status = adminTaskPriorities.find((item) => item.id === queue.priority);
  return (
    <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0, p: 1.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
        <Stack sx={{ flex: 1, minWidth: 0 }} spacing={0.25}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography variant="h6" component="h2">
              {queue.label}
            </Typography>
            <Label color={status?.color ?? 'default'}>
              {queue.count.toLocaleString()} {status?.label.toLowerCase() ?? 'pending'}
            </Label>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {moduleLabels[queue.module]}
          </Typography>
        </Stack>
        <DashboardWorkspaceLink
          href={query.isError ? undefined : dashboardSafeHref(data?.queue.href ?? queue.href)}
          label={`View all ${queue.label}`}
          icon="mdi:arrow-right"
          text={`View all ${queue.count.toLocaleString()}`}
        />
      </Stack>
      <AdminRecordsSearch value={paging.input} onChange={paging.setInput} />
      <AdminPhase2Records
        registerQueue={queue.id.startsWith('registers-')}
        rows={data?.items ?? []}
        kind="task"
        total={data?.totalCount ?? 0}
        loading={!data && !query.isError}
        refreshing={Boolean(data && query.isFetching)}
        error={query.isError}
        retry={query.refetch}
        pagination={paging}
        title={queue.label}
      />
      {(data || query.isError) && (
        <AdminRecordCount count={data?.totalCount ?? 0} available={Boolean(data)} />
      )}
    </Stack>
  );
}

export function AdminPhase2Tasks({
  scope,
  module,
  priority,
  search,
  summary,
  loading,
  error,
  retry,
  principal = false,
  insights,
  registerSummary,
}: {
  scope: AdminDashboardInput;
  module: AdminDashboardModule;
  priority: AdminTaskPriority | 'all';
  search: string;
  summary?: AdminTaskSummary;
  loading?: boolean;
  error?: boolean;
  retry: () => unknown;
  principal?: boolean;
  insights?: PrincipalReadState<PrincipalAttendanceInsights>;
  registerSummary?: StudentDashboardAttendanceToday;
}) {
  const params = useSearchParams();
  const insightQueues =
    insights?.currentData && !insights.isError ? principalInsightQueues(insights.currentData) : [];
  const queues = [...(summary?.queues ?? []), ...insightQueues].filter(
    (queue) =>
      queue.count > 0 &&
      includesModule(module, queue.module) &&
      (priority === 'all' || priority === queue.priority) &&
      `${queue.label} ${moduleLabels[queue.module]}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );
  const selected = queues.find((q) => q.id === params.get('queue')) ?? queues[0];
  const groups = principal
    ? [
        {
          id: 'overdue',
          label: 'Overdue',
          color: 'error',
          matches: (q: AdminTaskQueue) => q.priority === 'overdue',
        },
        {
          id: 'decisions',
          label: 'Pending decisions',
          color: 'default',
          matches: (q: AdminTaskQueue) =>
            q.priority === 'pending' && (q.module !== 'attendance' || q.id === 'leave-requests'),
        },
        {
          id: 'attendance',
          label: 'Attendance follow-up',
          color: 'default',
          matches: (q: AdminTaskQueue) =>
            q.priority === 'pending' && q.module === 'attendance' && q.id !== 'leave-requests',
        },
        {
          id: 'dueToday',
          label: 'Due today',
          color: 'warning',
          matches: (q: AdminTaskQueue) => q.priority === 'dueToday',
        },
      ]
    : adminTaskPriorities.map((group) => ({
        ...group,
        matches: (q: AdminTaskQueue) => q.priority === group.id,
      }));

  return (
    <Stack spacing={1.5}>
      {insights?.isError && (
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="body2" color="text.secondary">
            Attendance follow-up could not be loaded.
          </Typography>
          <Button size="small" onClick={insights.refetch}>
            Retry
          </Button>
        </Stack>
      )}
      {error && summary && (
        <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
          <Typography variant="caption" color="text.secondary">
            Last available tasks
          </Typography>
          <Button size="small" onClick={retry}>
            Retry
          </Button>
        </Stack>
      )}
      {error && !summary && !selected ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography>Tasks could not be loaded.</Typography>
            <Button size="small" onClick={retry}>
              Retry
            </Button>
          </Stack>
        </Paper>
      ) : (loading || insights?.isFetching) && !summary && !selected ? (
        <Skeleton variant="rounded" height={360} aria-label="Loading tasks" />
      ) : !selected ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <EmptyContent title="No matching tasks" sx={{ py: 2 }} />
        </Paper>
      ) : (
        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            borderRadius: 2,
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <Scrollbar
            ariaLabel="Task queues"
            sx={{
              width: { xs: 1, md: 280, lg: 320 },
              flex: { xs: '0 0 auto', md: '0 0 280px', lg: '0 0 320px' },
              maxHeight: { xs: 300, md: 'none' },
              borderRight: { md: 1 },
              borderBottom: { xs: 1, md: 0 },
              borderColor: 'divider',
              p: 1,
            }}
          >
            <Stack spacing={1}>
              {groups.map((group) => {
                const items = queues.filter(group.matches);
                if (!items.length) return null;
                return (
                  <Box key={group.id}>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 0.75 }}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor:
                            group.color === 'default' ? 'text.secondary' : `${group.color}.main`,
                        }}
                      />
                      <Typography variant="subtitle2">{group.label}</Typography>
                    </Stack>
                    <List disablePadding>
                      {items.map((queue) => (
                        <Box key={queue.id}>
                          <ListItemButton
                            selected={selected?.id === queue.id}
                            aria-label={`${queue.label}, ${queue.count} ${group.label.toLowerCase()}`}
                            onClick={() => updateDashboardQuery({ queue: queue.id })}
                            sx={{
                              borderRadius: 0.75,
                              minHeight: 40,
                              gap: 1,
                              '&.Mui-selected': { borderLeft: 3, borderColor: 'primary.main' },
                            }}
                          >
                            <Iconify
                              icon={moduleIcon[queue.module] ?? 'mdi:clipboard-list-outline'}
                              width={18}
                              sx={{ color: 'text.secondary', flexShrink: 0 }}
                            />
                            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                              {queue.label}
                            </Typography>
                            <Typography variant="subtitle2">
                              {queue.count.toLocaleString()}
                            </Typography>
                          </ListItemButton>
                          {principal &&
                            queue.id === 'registers-not-submitted' &&
                            registerSummary?.missing != null &&
                            registerSummary?.draft != null &&
                            registerSummary.missing + registerSummary.draft === queue.count && (
                              <Stack spacing={0.5} sx={{ pl: 5, pr: 1, pb: 1 }}>
                                <Stack direction="row" justifyContent="space-between">
                                  <Typography variant="caption" color="text.secondary">
                                    Draft
                                  </Typography>
                                  <Typography variant="caption">{registerSummary.draft}</Typography>
                                </Stack>
                                <Stack direction="row" justifyContent="space-between">
                                  <Typography variant="caption" color="text.secondary">
                                    Not started
                                  </Typography>
                                  <Typography variant="caption">
                                    {registerSummary.missing}
                                  </Typography>
                                </Stack>
                              </Stack>
                            )}
                        </Box>
                      ))}
                    </List>
                  </Box>
                );
              })}
            </Stack>
          </Scrollbar>
          {insights &&
          (selected.id === 'repeated-absences' || selected.id === 'low-attendance-classes') ? (
            <PrincipalAttendanceTask
              key={`${selected.id}:${JSON.stringify(scope)}`}
              query={insights}
              queue={selected.id}
            />
          ) : (
            <TaskDetails
              key={`${selected.id}:${JSON.stringify(scope)}`}
              scope={scope}
              queue={selected}
            />
          )}
        </Paper>
      )}
    </Stack>
  );
}
