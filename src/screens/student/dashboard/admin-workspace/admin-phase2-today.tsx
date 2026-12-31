import type { GrantedPermission } from 'src/utils/permissions';
import type {
  StudentModuleDashboardLink,
  StudentDashboardAttendanceToday,
} from 'src/redux/student/dashboard/student-module-dashboard-types';
import type {
  AdminActivity,
  AdminTaskQueue,
  AdminTaskSummary,
  AdminDashboardModule,
  AdminDashboardPeriod,
  PrincipalAttendanceInsights,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import Link from 'next/link';
import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Chart, useChart } from 'src/components/chart';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Card, Grid, Stack, Button, Typography, LinearProgress } from '@mui/material';
import { useGetAdminDashboardActivityRecordsQuery } from 'src/redux/student/dashboard/student-admin-dashboard-api';
import {
  studentPaths,
  studentPermissions,
  studentVisibilityPermissions,
  studentAttendanceNotificationPermissions,
} from 'src/constants/student-menu';

import { AdminDashboardOverview } from './admin-dashboard-overview';
import { PrincipalAttendancePreview } from './principal-phase2-insights';
import { StudentDashboardIcon } from '../components/student-dashboard-icon';
import { dashboardSafeHref, AdminPhase2Records } from './admin-phase2-records';
import { activityLabels, includesModule, liveDashboardOptions } from './admin-phase2-model';
import { AdminDashboardBirthdays, useAdminDashboardBirthdays } from './admin-dashboard-birthdays';
import {
  AdminReadState,
  AdminDashboardPanel,
  DashboardActionButton,
  DashboardWorkspaceLink,
} from './admin-dashboard-panel';

import type { AdminPreviewRequest } from './admin-phase2-preview';
import type { PrincipalReadState } from './principal-phase2-insights';
import type { StudentSectionQueries } from '../hooks/use-student-dashboard-sections';

type ReadState<T> = {
  currentData?: T;
  isFetching: boolean;
  isError: boolean;
  refetch: () => unknown;
};

const action = (
  label: string,
  href: string,
  icon: string,
  permission: string,
  visibility: string
) => ({ label, href, icon, permission, visibility });
const p = studentPermissions;
const v = studentVisibilityPermissions;
const inquiryAction = action(
  'Add inquiry',
  studentPaths.enrollment.inquiryNew,
  'mdi:account-plus-outline',
  'Students.Admissions.Inquiries.Add',
  v.admissions
);
const studentAction = action(
  'Find student',
  studentPaths.records.directory,
  'mdi:account-search-outline',
  p.records.studentList,
  v.records
);
const setupAction = action(
  'Student setup',
  studentPaths.onboarding.setup,
  'mdi:account-cog-outline',
  p.onboarding.setup,
  v.onboarding
);
const registerAction = action(
  'Open register',
  studentPaths.attendance.markAttendance,
  'mdi:calendar-check-outline',
  p.attendance.markAttendance,
  v.attendance
);
const quickActions: Record<AdminDashboardModule, ReturnType<typeof action>[]> = {
  all: [inquiryAction, studentAction, setupAction, registerAction],
  admissions: [
    inquiryAction,
    action(
      'Pipeline',
      studentPaths.enrollment.pipeline,
      'mdi:layers-outline',
      p.enrollment.applications,
      v.admissions
    ),
    action(
      'Assessments',
      studentPaths.enrollment.assessments,
      'mdi:clipboard-clock-outline',
      p.enrollment.assessments,
      v.admissions
    ),
    action(
      'Applications',
      studentPaths.enrollment.applications,
      'mdi:application-edit-outline',
      p.enrollment.applications,
      v.admissions
    ),
  ],
  onboarding: [
    setupAction,
    action(
      'Fee setup',
      `${studentPaths.onboarding.setup}?view=fees`,
      'mdi:clipboard-text-outline',
      p.onboarding.setup,
      v.onboarding
    ),
    action(
      'Credentials',
      `${studentPaths.onboarding.setup}?view=credentials`,
      'mdi:key-outline',
      p.onboarding.setup,
      v.onboarding
    ),
    action(
      'Onboarding settings',
      studentPaths.onboarding.settings,
      'mdi:cog-outline',
      p.onboarding.settings,
      v.onboarding
    ),
  ],
  records: [
    studentAction,
    action(
      'House management',
      studentPaths.records.houseManagement,
      'mdi:home-group',
      p.records.houseManagement,
      v.records
    ),
    action(
      'I-Card assignment',
      studentPaths.records.studentICard,
      'mdi:card-account-details-outline',
      p.records.studentICard,
      v.records
    ),
    action(
      'Certificates',
      studentPaths.records.certificates,
      'mdi:certificate-outline',
      p.records.certificates,
      v.records
    ),
  ],
  attendance: [
    registerAction,
    action(
      'Leave requests',
      studentPaths.attendance.leaveAndAbsent,
      'mdi:calendar-remove-outline',
      p.attendance.leaveAndAbsent,
      v.attendance
    ),
    action(
      'Attendance reports',
      studentPaths.attendance.reports,
      'mdi:chart-box-outline',
      p.attendance.reports,
      v.attendance
    ),
    action(
      'Attendance settings',
      studentPaths.attendance.settings.root,
      'mdi:cog-outline',
      p.attendance.settings.root,
      v.attendance
    ),
  ],
  notification: [
    action(
      'Delivery history',
      `${studentPaths.notification}?view=history`,
      'mdi:history',
      studentAttendanceNotificationPermissions.view,
      v.notification
    ),
    action(
      'Notification rules',
      studentPaths.notification,
      'mdi:bell-cog-outline',
      studentAttendanceNotificationPermissions.view,
      v.notification
    ),
  ],
};

const reviewDecision = action(
  'Review decisions',
  `${studentPaths.enrollment.applications}?dashboard=admission-decisions`,
  'mdi:gavel',
  'Students.Admissions.Applications.Add',
  v.admissions
);
const reviewSetup = { ...setupAction, label: 'Review setup' };
const viewRegisters = { ...registerAction, label: 'View registers' };
const principalQuickActions: Record<AdminDashboardModule, ReturnType<typeof action>[]> = {
  all: [reviewDecision, reviewSetup, viewRegisters, studentAction],
  admissions: [reviewDecision],
  onboarding: [reviewSetup],
  records: [studentAction],
  attendance: [
    viewRegisters,
    ...quickActions.attendance.filter((item) => item.label === 'Attendance reports'),
  ],
  notification: quickActions.notification.filter((item) => item.label === 'Delivery history'),
};

export function scopedDashboardHref(href: string, scopeQuery: string) {
  const [path, search] = href.split('?');
  const params = new URLSearchParams(search);
  new URLSearchParams(scopeQuery).forEach((value, key) => params.set(key, value));
  return `${path}?${params}`;
}

export function QuickActions({
  module,
  permissions,
  scopeQuery,
  principal = false,
  staff = false,
  staffLinks = [],
  registerHref,
  decisionHref,
  setupHref,
}: {
  module: AdminDashboardModule;
  permissions: GrantedPermission[];
  scopeQuery: string;
  principal?: boolean;
  staff?: boolean;
  staffLinks?: StudentModuleDashboardLink[];
  registerHref?: string;
  decisionHref?: string;
  setupHref?: string;
}) {
  const allowed = (principal ? principalQuickActions : quickActions)[module].filter(
    (item) =>
      hasGrantedPermission(permissions, item.permission) &&
      hasGrantedPermission(permissions, item.visibility) &&
      (!staff || item.label !== 'Open register' || Boolean(registerHref))
  );
  if (staff && allowed.length < 4) {
    const categories: Record<string, Exclude<AdminDashboardModule, 'all'>> = {
      inquiries: 'admissions',
      applications: 'admissions',
      assessments: 'admissions',
      reviews: 'admissions',
      onboarding: 'onboarding',
      directory: 'records',
      documents: 'records',
      transitions: 'records',
      reports: 'records',
      leave: 'attendance',
      'attendance-reports': 'attendance',
    };
    staffLinks.forEach((link) => {
      if (allowed.length >= 4) return;
      if (
        categories[link.id] &&
        includesModule(module, categories[link.id]) &&
        !allowed.some((item) => item.href === link.href) &&
        hasGrantedPermission(permissions, link.permission) &&
        hasGrantedPermission(permissions, link.visibilityPermission)
      ) {
        allowed.push(
          action(link.label, link.href, link.icon, link.permission, link.visibilityPermission)
        );
      }
    });
  }
  if (!allowed.length) return null;
  return (
    <AdminDashboardPanel title="Quick actions" icon="mdi:lightning-bolt-outline">
      <Grid container spacing={1}>
        {allowed.map(({ label, href, icon }) => {
          const destinations: Record<string, string | undefined> = {
            'View registers': registerHref,
            'Review decisions': decisionHref,
            'Review setup': setupHref,
          };
          const destination = principal
            ? destinations[label]
            : staff && label === 'Open register'
              ? registerHref
              : undefined;
          if (principal && label === 'View registers' && !destination) return null;
          return (
            <Grid key={label} size={{ xs: 6, sm: 3 }}>
              <Button
                fullWidth
                component={Link}
                href={dashboardSafeHref(destination) ?? scopedDashboardHref(href, scopeQuery)}
                variant="outlined"
                color="inherit"
                sx={{
                  minHeight: 80,
                  height: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.75,
                  px: 0.5,
                  textAlign: 'center',
                  whiteSpace: 'normal',
                }}
              >
                <StudentDashboardIcon icon={icon} size={26} />
                {label}
              </Button>
            </Grid>
          );
        })}
      </Grid>
    </AdminDashboardPanel>
  );
}

export function ActivityCard({
  query,
  module,
  period,
  preview,
}: {
  query: ReadState<AdminActivity>;
  module: AdminDashboardModule;
  period: AdminDashboardPeriod;
  preview: (request: AdminPreviewRequest) => void;
}) {
  return (
    <AdminDashboardPanel title="Today's activity" icon="mdi:calendar-blank-outline">
      <AdminReadState query={query}>
        {(data) => (
          <Grid container spacing={1}>
            {data.milestones
              .filter((item) =>
                includesModule(module, item.id === 'setupCompleted' ? 'onboarding' : 'admissions')
              )
              .map((item) => (
                <Grid key={item.id} size={{ xs: 6, md: 3 }}>
                  <Card
                    variant="outlined"
                    sx={{
                      p: 1,
                      borderRadius: 1.5,
                      height: 1,
                      minWidth: 0,
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <Typography variant="body2" sx={{ flexGrow: 1, overflowWrap: 'anywhere' }}>
                      {activityLabels[item.id] ?? item.label}
                    </Typography>
                    <Stack direction="row" alignItems="center" justifyContent="space-between">
                      <Typography variant="h5">{fNumber(item.value)}</Typography>
                      <DashboardActionButton
                        label={`View ${item.label}`}
                        onClick={() =>
                          preview({
                            kind: 'activity',
                            metric: item.id,
                            label: item.label,
                            href: item.href,
                            period,
                          })
                        }
                      />
                    </Stack>
                  </Card>
                </Grid>
              ))}
            {!data.milestones.length && (
              <EmptyContent title="No activity available" sx={{ py: 1 }} />
            )}
          </Grid>
        )}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

const attentionOrder = [
  'inquiry-followups-overdue',
  'admission-decisions',
  'setup-attention',
  'registers-pending',
  'details-pending',
  'leave-requests',
];
const attentionLabel: Record<string, string> = {
  'inquiry-followups-overdue': 'Overdue follow-ups',
  'registers-not-submitted': 'Registers not submitted',
  'registers-review': 'Registers need review',
  'setup-overdue': 'Overdue setup',
};

export function Attention({
  query,
  module,
  setup,
  preview,
  openTasks,
  principal = false,
  staff = false,
}: {
  query: ReadState<AdminTaskSummary>;
  module: AdminDashboardModule;
  setup?: AdminTaskQueue;
  preview: (request: AdminPreviewRequest) => void;
  openTasks: () => void;
  principal?: boolean;
  staff?: boolean;
}) {
  return (
    <AdminDashboardPanel
      title="Needs attention"
      icon="mdi:alert-circle-outline"
      action={
        <Button size="small" onClick={openTasks} endIcon={<Iconify icon="mdi:chevron-right" />}>
          View tasks
        </Button>
      }
    >
      <AdminReadState query={query}>
        {(data) => {
          const registerQueues = data.queues.filter(
            (q) => q.id === 'registers-not-submitted' || q.id === 'registers-review'
          );
          const combined =
            registerQueues.length === 2
              ? [
                  ...data.queues.filter((q) => !registerQueues.includes(q)),
                  {
                    ...registerQueues[0],
                    id: 'registers-pending',
                    label: 'Pending attendance registers',
                    count: registerQueues.reduce((sum, q) => sum + q.count, 0),
                    href: undefined,
                  },
                ]
              : data.queues;
          const available = setup
            ? [
                ...combined.filter(
                  (q) => !['setup-overdue', 'setup-due-today', 'setup-blockers'].includes(q.id)
                ),
                setup,
              ]
            : combined;
          const order = principal
            ? [
                'admission-decisions',
                'setup-overdue',
                'registers-not-submitted',
                'leave-requests',
                'onboarding-ready',
              ]
            : staff
              ? [
                  'inquiry-followups-overdue',
                  'admission-decisions',
                  'setup-blockers',
                  'registers-not-submitted',
                  'leave-requests',
                ]
              : attentionOrder;
          const queues = available
            .filter(
              (q) =>
                q.count > 0 &&
                includesModule(module, q.module) &&
                (!(principal || staff) || order.includes(q.id))
            )
            .sort(
              (a, b) =>
                (order.indexOf(a.id) < 0 ? 99 : order.indexOf(a.id)) -
                (order.indexOf(b.id) < 0 ? 99 : order.indexOf(b.id))
            )
            .slice(0, 6);
          return queues.length ? (
            <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
              {queues.map((queue: AdminTaskQueue) => (
                <Stack direction="row" key={queue.id} alignItems="center" gap={1} sx={{ py: 0.25 }}>
                  <StudentDashboardIcon
                    tone="neutral"
                    size={20}
                    containerSize={32}
                    icon={
                      queue.priority === 'overdue'
                        ? 'mdi:clock-alert-outline'
                        : 'mdi:clipboard-list-outline'
                    }
                  />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {attentionLabel[queue.id] ?? queue.label}
                  </Typography>
                  <Typography
                    variant="subtitle1"
                    color={
                      queue.priority === 'overdue'
                        ? 'error.main'
                        : queue.id === 'setup-attention' || queue.id === 'setup-blockers'
                          ? 'warning.dark'
                          : 'text.primary'
                    }
                  >
                    {fNumber(queue.count)}
                  </Typography>
                  <DashboardActionButton
                    label={`View ${queue.label}`}
                    onClick={() =>
                      preview({
                        kind: 'queue',
                        queue: queue.id,
                        label: queue.label,
                        href: queue.href,
                      })
                    }
                  />
                </Stack>
              ))}
            </Stack>
          ) : (
            <EmptyContent title="Nothing needs attention in this scope." sx={{ py: 2 }} />
          );
        }}
      </AdminReadState>
    </AdminDashboardPanel>
  );
}

function AttendanceDonut({ summary }: { summary: StudentDashboardAttendanceToday }) {
  const theme = useTheme();
  const counts = summary.studentAttendance;
  const rows = counts
    ? [
        { name: 'Present', value: counts.present, color: theme.palette.primary.main },
        { name: 'Absent', value: counts.absent, color: theme.palette.error.light },
        { name: 'On leave', value: counts.onApprovedLeave, color: theme.palette.grey[400] },
        ...(counts.notMarkedStudents == null
          ? []
          : [
              {
                name: 'Not marked',
                value: counts.notMarkedStudents,
                color: theme.palette.grey[500],
              },
            ]),
      ]
    : [];
  const options = useChart({
    labels: rows.map((row) => row.name),
    colors: rows.map((row) => row.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '78%', labels: { total: { show: false } } } } },
    chart: { animations: { enabled: false } },
    highcharts: { accessibility: { enabled: true }, exporting: { enabled: false } },
  });
  const marked =
    counts?.markedStudents ??
    (counts ? counts.present + counts.absent + counts.onApprovedLeave : undefined);
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      gap={1}
      alignItems="center"
      sx={{ flex: 1, minWidth: 0 }}
    >
      {marked != null && rows.some((row) => row.value > 0) && (
        <Box sx={{ width: 148, height: 148, flexShrink: 0, position: 'relative' }}>
          <Chart
            type="donut"
            series={rows.map((row) => row.value)}
            options={options}
            height={148}
          />
          <Stack
            sx={{
              position: 'absolute',
              inset: 0,
              justifyContent: 'center',
              alignItems: 'center',
              pointerEvents: 'none',
            }}
          >
            <Typography variant="subtitle1">
              {fNumber(marked)}
              {counts?.expectedStudents != null && ` / ${fNumber(counts.expectedStudents)}`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Marked
            </Typography>
          </Stack>
        </Box>
      )}
      {rows.length ? (
        <Stack sx={{ flex: 1, width: 1 }}>
          {rows.map((row) => (
            <Stack
              direction="row"
              key={row.name}
              alignItems="center"
              gap={1}
              sx={{ py: 0.4, borderBottom: 1, borderColor: 'divider' }}
            >
              <Box
                sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: row.color, flexShrink: 0 }}
              />
              <Typography variant="body2" sx={{ flex: 1 }}>
                {row.name}
              </Typography>
              <Typography variant="subtitle2">{fNumber(row.value)}</Typography>
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Student marks unavailable
        </Typography>
      )}
    </Stack>
  );
}

function Attendance({
  query,
  principal = false,
}: {
  query: StudentSectionQueries['attendance'];
  principal?: boolean;
}) {
  const summary = query.currentData?.attendanceToday;
  return (
    <AdminDashboardPanel title="Today's attendance" icon="mdi:calendar-check-outline" query={query}>
      {!summary || summary.availability !== 'available' ? (
        <EmptyContent title="No attendance registers" sx={{ py: 1 }} />
      ) : (
        <Stack direction={{ xs: 'column', lg: 'row' }} alignItems={{ lg: 'center' }} gap={1.5}>
          <AttendanceDonut summary={summary} />
          <Stack
            spacing={1}
            sx={{
              flex: 1,
              minWidth: 0,
              borderLeft: { lg: 1 },
              borderColor: 'divider',
              pl: { lg: 1.5 },
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography variant="subtitle2">Registers submitted</Typography>
              <Typography variant="h6">
                {summary.submitted == null || summary.expected == null
                  ? '—'
                  : `${fNumber(summary.submitted)} / ${fNumber(summary.expected)}`}
              </Typography>
            </Stack>
            {summary.expected != null && summary.expected > 0 && summary.submitted != null && (
              <LinearProgress
                variant="determinate"
                aria-label="Registers submitted"
                value={Math.min(100, (summary.submitted / summary.expected) * 100)}
                sx={{ height: 8, borderRadius: 1, bgcolor: 'background.neutral' }}
              />
            )}
            {principal && (summary.draft != null || summary.missing != null) && (
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {summary.draft != null && (
                  <Typography variant="caption" color="text.secondary">
                    {fNumber(summary.draft)} draft
                  </Typography>
                )}
                {summary.missing != null && (
                  <Typography variant="caption" color="text.secondary">
                    {fNumber(summary.missing)} not started
                  </Typography>
                )}
              </Stack>
            )}
            {!principal && Boolean(summary.review) && (
              <Typography variant="caption" color="warning.dark">
                {fNumber(summary.review ?? 0)} need review
              </Typography>
            )}
            <Box>
              <DashboardWorkspaceLink
                href={dashboardSafeHref(summary.href)}
                label="Open registers"
                text="Open registers"
                icon="mdi:calendar-check-outline"
              />
            </Box>
          </Stack>
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}

export function RecentActivity({
  query,
  period,
  module,
  preview,
}: {
  query: ReadState<AdminActivity>;
  period: AdminDashboardPeriod;
  module: AdminDashboardModule;
  preview: (request: AdminPreviewRequest) => void;
}) {
  const [metric, setMetric] = useState('all');
  const metrics = (query.currentData?.milestones ?? []).filter((item) =>
    includesModule(module, item.id === 'setupCompleted' ? 'onboarding' : 'admissions')
  );
  const selected = metric === 'all' || metrics.some((item) => item.id === metric) ? metric : 'all';
  const eligible = new Set(metrics.map((item) => item.id));
  const filteredActivity = useGetAdminDashboardActivityRecordsQuery(
    { ...period, metric: selected, skipCount: 0, maxResultCount: 5 },
    { ...liveDashboardOptions, skip: selected === 'all' }
  );
  const rows =
    selected === 'all'
      ? (query.currentData?.recent ?? []).filter((row) => eligible.has(row.metric))
      : (filteredActivity.currentData?.items ?? []);
  const loading =
    selected === 'all'
      ? query.isFetching && !query.currentData
      : filteredActivity.isFetching && !filteredActivity.currentData;
  const error = selected === 'all' ? query.isError : filteredActivity.isError;
  return (
    <AdminDashboardPanel
      title="Recent activity"
      icon="mdi:history"
      action={
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Box sx={{ minWidth: 155 }}>
            <CustomSelect
              label="Milestone"
              value={selected}
              multiple={false}
              options={[
                { id: 'all', name: 'All milestones' },
                ...metrics.map((m) => ({ id: m.id, name: m.label })),
              ]}
              labelKey="name"
              valueKey="id"
              onChange={(value) => setMetric(String(value))}
            />
          </Box>
          <Button
            size="small"
            disabled={!metrics.length}
            endIcon={<Iconify icon="mdi:chevron-right" />}
            onClick={() =>
              preview({
                kind: 'activity',
                label: selected === 'all' ? 'Recent activity' : activityLabels[selected],
                metric: selected,
                period,
                href: metrics.find((m) => m.id === selected)?.href,
              })
            }
          >
            Show more
          </Button>
        </Stack>
      }
    >
      {!loading && !error && !rows.length ? (
        <EmptyContent
          title="No recent activity"
          sx={{ py: 2 }}
          slotProps={{ img: { maxWidth: 112 } }}
        />
      ) : (
        <AdminPhase2Records
          kind="activity"
          title="Recent activity"
          rows={rows.slice(0, 5)}
          total={rows.length}
          loading={loading}
          error={error}
          retry={selected === 'all' ? query.refetch : filteredActivity.refetch}
          compact
        />
      )}
    </AdminDashboardPanel>
  );
}

export function AdminPhase2Today({
  queries,
  activity,
  tasks,
  module,
  permissions,
  links,
  period,
  birthdays,
  birthdaysHref,
  scopeQuery,
  preview,
  openTasks,
  principal = false,
  insights,
  openInsightQueue,
}: {
  queries: StudentSectionQueries;
  activity: ReadState<AdminActivity>;
  tasks: ReadState<AdminTaskSummary>;
  module: AdminDashboardModule;
  permissions: GrantedPermission[];
  links: StudentModuleDashboardLink[];
  period: AdminDashboardPeriod;
  birthdays: ReturnType<typeof useAdminDashboardBirthdays>;
  birthdaysHref?: string;
  scopeQuery: string;
  preview: (request: AdminPreviewRequest) => void;
  openTasks: () => void;
  principal?: boolean;
  insights?: PrincipalReadState<PrincipalAttendanceInsights>;
  openInsightQueue?: (queue: string) => void;
}) {
  const showActivity =
    (module === 'all' || module === 'admissions' || module === 'onboarding') &&
    (!principal ||
      links.some((link) => ['inquiries', 'applications', 'onboarding'].includes(link.id)));
  const showAttendance =
    includesModule(module, 'attendance') && links.some((link) => link.id === 'attendance');
  const showBirthdays = Boolean(birthdaysHref && includesModule(module, 'records'));
  const setupMetric =
    !principal &&
    links.some((link) => link.id === 'onboarding') &&
    queries.admissions.currentData?.metrics.find(
      (metric) => metric.id === 'attention' && hasGrantedPermission(permissions, metric.permission)
    );
  const setupAttention: AdminTaskQueue | undefined = setupMetric
    ? {
        id: 'setup-attention',
        module: 'onboarding',
        priority: 'pending',
        label: 'Setup needing attention',
        count: setupMetric.value,
        href: setupMetric.href,
      }
    : undefined;
  const snapshots: Record<string, string> = {
    openInquiries: 'snapshot-open-inquiries',
    pipeline: 'snapshot-pipeline',
    setup: 'snapshot-setup',
    active: 'snapshot-active-students',
    ready: 'onboarding-ready',
  };
  const overviewLinks = links.filter(
    (link) =>
      module === 'all' ||
      (module === 'admissions' && ['inquiries', 'applications'].includes(link.id)) ||
      (module === 'onboarding' && link.id === 'onboarding') ||
      (module === 'records' && link.id === 'directory')
  );
  return (
    <Stack spacing={1.5}>
      <AdminDashboardOverview
        queries={queries}
        links={overviewLinks}
        permissions={permissions}
        principal={principal}
        onPreview={(metric) =>
          preview({
            kind: 'queue',
            label: metric.label,
            queue: snapshots[metric.id],
            href: metric.href,
          })
        }
      />
      <Grid container spacing={1.5} alignItems="stretch">
        <Grid size={{ xs: 12, lg: showAttendance ? 5 : 12 }}>
          <Attention
            query={tasks}
            module={module}
            setup={setupAttention}
            preview={preview}
            openTasks={openTasks}
            principal={principal}
          />
        </Grid>
        {showAttendance && (
          <Grid size={{ xs: 12, lg: 7 }}>
            <Attendance query={queries.attendance} principal={principal} />
          </Grid>
        )}
        {showActivity && (
          <Grid size={{ xs: 12, lg: 7 }}>
            <ActivityCard query={activity} module={module} period={period} preview={preview} />
          </Grid>
        )}
        <Grid size={{ xs: 12, lg: showActivity ? 5 : 12 }}>
          <QuickActions
            module={module}
            permissions={permissions}
            scopeQuery={scopeQuery}
            principal={principal}
            registerHref={queries.attendance.currentData?.attendanceToday?.href ?? undefined}
            decisionHref={
              tasks.currentData?.queues.find((queue) => queue.id === 'admission-decisions')?.href ??
              undefined
            }
            setupHref={
              queries.admissions.currentData?.metrics.find((metric) => metric.id === 'setup')
                ?.href ?? undefined
            }
          />
        </Grid>
        {principal && insights && openInsightQueue && (
          <>
            <Grid size={{ xs: 12, lg: 6 }}>
              <PrincipalAttendancePreview
                query={insights}
                queue="low-attendance-classes"
                openQueue={openInsightQueue}
              />
            </Grid>
            {insights.currentData?.repeatedAbsenceDetailsVisible !== false && (
              <Grid size={{ xs: 12, lg: 6 }}>
                <PrincipalAttendancePreview
                  query={insights}
                  queue="repeated-absences"
                  openQueue={openInsightQueue}
                />
              </Grid>
            )}
          </>
        )}
        {showActivity && (
          <Grid size={{ xs: 12, lg: showBirthdays ? 7 : 12 }}>
            <RecentActivity query={activity} period={period} module={module} preview={preview} />
          </Grid>
        )}
        {birthdaysHref && includesModule(module, 'records') && (
          <Grid size={{ xs: 12, lg: showActivity ? 5 : 12 }}>
            <AdminDashboardBirthdays query={birthdays} birthdaysHref={birthdaysHref} />
          </Grid>
        )}
      </Grid>
    </Stack>
  );
}
