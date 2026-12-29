'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';
import type {
  TransportDashboardTarget,
  TransportDashboardDirection,
  TransportDashboardTasksData,
  TransportDashboardPhase2Data,
} from 'src/redux/transport/dashboard-phase2-api';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { formatWallClockTime } from 'src/utils/time-of-day';
import { fDate, fTime, fDateTime } from 'src/utils/format-time';
import CustomizableTable from 'src/components/customizabaleTable';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import { DashboardAnimatedCount } from 'src/screens/student/dashboard/admin-workspace/admin-dashboard-overview';
import {
  DashboardActionLink,
  DashboardMetricIcon,
} from 'src/screens/student/dashboard/admin-workspace/admin-dashboard-panel';
import {
  Box,
  Card,
  Grid,
  Stack,
  Button,
  Skeleton,
  Typography,
  CardActionArea,
  ListItemButton,
} from '@mui/material';

import {
  DashboardViewAll,
  DashboardPanelBody,
  TransportDashboardPanel,
} from './TransportDashboardPanel';
import {
  SeatAllocationPanel,
  MembershipGrowthPanel,
  VehicleAvailabilityPanel,
} from './TransportDashboardInsightCharts';
import {
  ZoneDemandPanel,
  RouteCapacityPanel,
  MostUsedStopsPanel,
  AttendanceTrendPanel,
  DirectionUtilizationPanel,
} from './TransportDashboardCharts';

type Operation = TransportDashboardOverview['operations'][number];
type Reminder = TransportDashboardOverview['reminders'][number];

export type DashboardActionLinks = {
  operations?: (direction: TransportDashboardDirection) => string | undefined;
  operation?: (operation: Operation) => string | undefined;
  reminder?: (item: Reminder) => string | undefined;
  stops?: string;
  members?: string;
  staff?: string;
  vehicles?: string;
  routes?: string;
  seating?: string;
};

type PanelProps = {
  overview?: TransportDashboardPhase2Data;
  isLoading: boolean;
  links?: DashboardActionLinks;
};

type QuickAction = { label: string; icon: string; href: string };

type TodayPanelProps = PanelProps & {
  direction: TransportDashboardDirection;
  tasks?: TransportDashboardTasksData;
  tasksLoading?: boolean;
  onOpenTask: (queue?: string) => void;
  onRetryTasks?: () => void;
  quickActions?: QuickAction[];
  activityHref?: (target: TransportDashboardTarget) => string | undefined;
  metricActions?: Partial<Record<DashboardMetric, () => void>>;
};

export type DashboardMetric = 'members' | 'staff' | 'vehicles' | 'routes';

function DashboardTotals({
  overview,
  isLoading,
  links,
  metricActions,
}: PanelProps & { metricActions?: TodayPanelProps['metricActions'] }) {
  const totals = overview?.totals;
  const staffDetail =
    totals &&
    (totals.drivers != null && totals.attendants != null
      ? `${fNumber(totals.drivers)} ${totals.drivers === 1 ? 'driver' : 'drivers'} · ${fNumber(totals.attendants)} ${totals.attendants === 1 ? 'attendant' : 'attendants'}`
      : `${fNumber(totals.assignedDrivers)} assigned ${totals.assignedDrivers === 1 ? 'driver' : 'drivers'}`);
  const metrics = [
    {
      id: 'members' as const,
      title: 'Total Members',
      icon: 'mdi:account-group-outline',
      value: totals?.members,
      detail:
        totals &&
        `${fNumber(totals.studentMembers)} students · ${fNumber(totals.employeeMembers)} staff riders`,
      href: links?.members,
      action: metricActions?.members
        ? 'View transport members'
        : 'View approved transport requests',
    },
    {
      id: 'staff' as const,
      title: 'Total Staff',
      icon: 'mdi:account-outline',
      value: totals?.staff,
      detail: staffDetail,
      href: links?.staff,
      action: 'View transport staff',
    },
    {
      id: 'vehicles' as const,
      title: 'Total Vehicles',
      icon: 'mdi:bus',
      value: totals?.vehicles,
      detail:
        totals &&
        `${fNumber(totals.activeVehicles)} active · ${fNumber(totals.maintenanceVehicles)} in maintenance`,
      href: links?.vehicles,
      action: 'View transport vehicles',
    },
    {
      id: 'routes' as const,
      title: 'Total Routes',
      icon: 'mdi:map-marker-path',
      value: totals?.routes,
      detail:
        totals &&
        `${fNumber(totals.publishedRoutes)} published · ${fNumber(totals.draftRoutes)} draft`,
      href: links?.routes,
      action: 'View transport routes',
    },
  ];

  return (
    <Grid container spacing={1.5} aria-label="Transport dashboard totals">
      {metrics.map((metric) => {
        const cardSx = {
          p: 1.5,
          minHeight: 84,
          height: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          textAlign: 'left',
        } as const;
        const onOpen = totals ? metricActions?.[metric.id] : undefined;
        const href = totals && !onOpen ? metric.href : undefined;
        const actionLabel = [
          metric.action,
          metric.value == null ? undefined : fNumber(metric.value),
          metric.detail,
        ]
          .filter(Boolean)
          .join(', ');
        const content = (
          <>
            <DashboardMetricIcon icon={metric.icon} />
            <Stack sx={{ alignSelf: 'stretch', minWidth: 0, flex: 1 }} spacing={0.25}>
              <Typography variant="body2" component="h2" fontWeight={600}>
                {metric.title}
              </Typography>
              {isLoading ? (
                <Skeleton width={48} height={31} aria-label={`Loading ${metric.title}`} />
              ) : metric.value != null ? (
                <DashboardAnimatedCount key={metric.value} value={metric.value} />
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Unavailable
                </Typography>
              )}
              {isLoading ? (
                <Skeleton width={120} />
              ) : metric.detail ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {metric.detail}
                </Typography>
              ) : null}
            </Stack>
            {(href || onOpen) && (
              <Iconify
                icon="mdi:chevron-right"
                width={18}
                sx={{ color: 'text.secondary', flexShrink: 0 }}
                aria-hidden
              />
            )}
          </>
        );
        return (
          <Grid key={metric.title} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card variant="outlined" aria-busy={isLoading} sx={{ height: 1, borderRadius: 2 }}>
              {onOpen ? (
                <CardActionArea onClick={onOpen} aria-label={actionLabel} sx={cardSx}>
                  {content}
                </CardActionArea>
              ) : href ? (
                <CardActionArea
                  component={Link}
                  href={href}
                  prefetch={false}
                  aria-label={actionLabel}
                  sx={cardSx}
                >
                  {content}
                </CardActionArea>
              ) : (
                <Box sx={cardSx}>{content}</Box>
              )}
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}

function timeLabel(value: string | null) {
  return value ? formatWallClockTime(value) : '—';
}

function AttendanceStatus({ status }: { status: Operation['status'] }) {
  if (status == null) {
    return (
      <Typography variant="caption" color="text.secondary">
        Unavailable
      </Typography>
    );
  }
  if (status === 'Completed') return <Label color="success">Completed</Label>;
  if (status === 'InProgress') return <Label color="info">In progress</Label>;
  return <Label>Not started</Label>;
}

function OperationsMetrics({
  overview,
  operations,
}: {
  overview: TransportDashboardPhase2Data;
  operations: Operation[];
}) {
  const countsAvailable =
    overview.attendanceAvailable && operations.every((row) => row.status != null);
  const metrics = [
    { title: 'Scheduled', value: operations.length, icon: 'mdi:calendar-blank-outline' },
    {
      title: 'Not started',
      value: countsAvailable ? operations.filter((row) => row.status === 'Scheduled').length : null,
      icon: 'mdi:clock-outline',
    },
    {
      title: 'In progress',
      value: countsAvailable
        ? operations.filter((row) => row.status === 'InProgress').length
        : null,
      icon: 'mdi:progress-clock',
    },
    {
      title: 'Completed',
      value: countsAvailable ? operations.filter((row) => row.status === 'Completed').length : null,
      icon: 'mdi:check-circle-outline',
    },
  ];
  return (
    <Grid container spacing={0.75} aria-label="Service status totals">
      {metrics.map((metric) => (
        <Grid key={metric.title} size={{ xs: 6, sm: 3 }}>
          <Card
            variant="outlined"
            sx={{
              height: 1,
              p: 1,
              display: 'flex',
              gap: 0.75,
              alignItems: 'center',
              borderRadius: 1,
            }}
          >
            <Iconify
              icon={metric.icon}
              width={20}
              sx={{
                color: metric.title === 'Completed' ? 'success.main' : 'text.secondary',
                flexShrink: 0,
              }}
              aria-hidden
            />
            <Stack sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">
                {metric.title}
              </Typography>
              <Typography variant="subtitle1" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {metric.value == null ? '—' : fNumber(metric.value)}
              </Typography>
            </Stack>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

function OperationsPanel({
  overview,
  isLoading,
  links,
  direction,
}: PanelProps & { direction: TransportDashboardDirection }) {
  const [expanded, setExpanded] = useState(false);
  const operations = (overview?.operations ?? []).filter(
    (item) => direction === 'Both' || direction === item.direction
  );
  const operationLink = links?.operation;
  const operationsHref = links?.operations?.(direction);
  const columns = useMemo<IColumn[]>(
    () =>
      (
        [
          {
            id: 'routeName',
            label: 'Route',
            width: '25%',
            rowHeader: true,
            render: (value) => <TableOverflowText variant="body2">{value}</TableOverflowText>,
          },
          { id: 'direction', label: 'Direction', width: '14%' },
          {
            id: 'startTime',
            label: 'Time',
            width: '15%',
            render: (_, row) => (
              <TableOverflowText variant="body2">{timeLabel(row.startTime)}</TableOverflowText>
            ),
          },
          {
            id: 'vehicle',
            label: 'Vehicle / Driver',
            width: '25%',
            render: (_, row) => (
              <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                <TableOverflowText variant="body2">
                  {row.vehicle ||
                    (row.vehicleAssigned === true
                      ? 'Assigned'
                      : row.vehicleAssigned === false
                        ? 'Unassigned'
                        : 'Unavailable')}
                </TableOverflowText>
                <TableOverflowText variant="caption" color="text.secondary">
                  {row.driver ||
                    (row.driverAssigned === true
                      ? 'Assigned'
                      : row.driverAssigned === false
                        ? 'Unassigned'
                        : 'Unavailable')}
                </TableOverflowText>
              </Stack>
            ),
          },
          {
            id: 'status',
            label: 'Status',
            width: '16%',
            render: (_, row) => <AttendanceStatus status={row.status as Operation['status']} />,
          },
          ...(operationLink
            ? [
                {
                  id: 'action',
                  label: '',
                  visibilityLabel: 'Action',
                  width: 40,
                  render: (_, row) => (
                    <DashboardActionLink
                      href={operationLink(row as Operation)}
                      label={`Open ${row.routeName} ${row.direction} attendance`}
                    />
                  ),
                } satisfies IColumn,
              ]
            : []),
        ] satisfies IColumn[]
      ).map((column) => ({ ...column, isSort: false, isFilter: false })),
    [operationLink]
  );

  return (
    <TransportDashboardPanel
      title="Today's Operations"
      icon="mdi:calendar-clock-outline"
      help="Scheduled services for the selected date, route and direction, with their recorded attendance status."
      action={
        operations.length > 4 ? (
          <Button
            size="small"
            color="inherit"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? 'Show less' : 'View all'}
          </Button>
        ) : operationsHref ? (
          <DashboardViewAll
            href={operationsHref}
            label="Open transport attendance"
            text="Open attendance"
          />
        ) : undefined
      }
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        emptyMessage="No services scheduled for this selection."
        height={224}
      >
        <Stack spacing={1.5}>
          {overview && <OperationsMetrics overview={overview} operations={operations} />}
          <CustomizableTable
            tableId="transport-dashboard-operations"
            variant="embedded"
            columns={columns}
            data={expanded ? operations : operations.slice(0, 4)}
            getRowKey={(row) => row.id}
            showToolbar={false}
            isPagination={false}
            isFilter={false}
            isSearch={false}
            isShowedDense={false}
            noDataText="No services scheduled for this selection."
            wrapperProps={{ sx: { minHeight: 0, minWidth: 0 } }}
            tableContainerProps={{
              sx: {
                '& .MuiTable-root': { tableLayout: 'fixed', minWidth: 530 },
                '& .MuiTableCell-head, & .MuiTableCell-body:not([colspan])': { px: 0.75, py: 0.5 },
              },
            }}
          />
        </Stack>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

const attentionOrder = [
  'unmarked-attendance',
  'incomplete-attendance',
  'pending-requests',
  'unassigned-seats',
  'assignment-gaps',
  'fare-pending',
  'expired-documents',
  'expired-licences',
  'missing-documents',
  'service-due',
];

const attentionPriority = { overdue: 0, dueToday: 1, pending: 2 } as const;

const queueIcons: Record<string, string> = {
  attendance: 'mdi:calendar-check-outline',
  requests: 'mdi:file-document-outline',
  seating: 'mdi:seat-passenger',
  routes: 'mdi:bus',
  vehicles: 'mdi:bus',
  staff: 'mdi:card-account-details-outline',
  pricing: 'mdi:cash-clock',
};

function AttentionPanel({
  tasks,
  tasksLoading,
  onOpenTask,
  onRetryTasks,
}: Pick<TodayPanelProps, 'tasks' | 'tasksLoading' | 'onOpenTask' | 'onRetryTasks'>) {
  const positiveQueues = (tasks?.queues ?? []).filter((queue) => queue.count > 0);
  const items = [...positiveQueues]
    .sort((a, b) => {
      const rank = (id: string) => {
        const index = attentionOrder.indexOf(id);
        return index < 0 ? attentionOrder.length : index;
      };
      return (
        attentionPriority[a.priority] - attentionPriority[b.priority] || rank(a.id) - rank(b.id)
      );
    })
    .slice(0, 6);

  return (
    <TransportDashboardPanel
      title="Needs Attention"
      icon="mdi:clipboard-alert-outline"
      help="Pending transport work. Select a task to review and resolve individual records."
      action={
        tasks && (
          <Button
            size="small"
            color="inherit"
            aria-label="View all tasks"
            onClick={() => onOpenTask()}
          >
            View all
          </Button>
        )
      }
    >
      {!tasks && !tasksLoading && onRetryTasks ? (
        <Stack spacing={1} alignItems="center" justifyContent="center" sx={{ minHeight: 224 }}>
          <Typography variant="body2" color="text.secondary">
            Task information unavailable.
          </Typography>
          <Button size="small" color="inherit" onClick={onRetryTasks}>
            Retry
          </Button>
        </Stack>
      ) : (
        <DashboardPanelBody
          available={Boolean(tasks)}
          isLoading={Boolean(tasksLoading) && !tasks}
          empty={!items.length}
          emptyMessage="No transport items need attention."
          unavailableMessage="Task information unavailable."
          height={224}
        >
          <Box
            component="ul"
            aria-label="Work needing attention"
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              overflow: 'hidden',
            }}
          >
            {items.map((queue) => (
              <Box
                component="li"
                key={queue.id}
                sx={{ '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' } }}
              >
                <ListItemButton
                  component="button"
                  onClick={() => onOpenTask(queue.id)}
                  aria-label={`${queue.label}, ${fNumber(queue.count)} ${queue.count === 1 ? 'task' : 'tasks'}`}
                  sx={{ width: 1, minHeight: 38, gap: 1, px: 1, py: 0.75, textAlign: 'left' }}
                >
                  <Iconify
                    icon={queueIcons[queue.category] ?? 'mdi:clipboard-text-outline'}
                    width={20}
                    sx={{ flexShrink: 0, color: 'text.secondary' }}
                    aria-hidden
                  />
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                    {queue.label}
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fNumber(queue.count)}
                  </Typography>
                  <Iconify
                    icon="mdi:chevron-right"
                    width={18}
                    sx={{ color: 'text.secondary' }}
                    aria-hidden
                  />
                </ListItemButton>
              </Box>
            ))}
          </Box>
        </DashboardPanelBody>
      )}
    </TransportDashboardPanel>
  );
}

const REMINDER_META: Record<Reminder['type'], { icon: string; label: string }> = {
  ServiceDue: { icon: 'mdi:bus', label: 'Vehicle service due' },
  LicenceExpiry: { icon: 'mdi:card-account-details-outline', label: 'Licence expiry' },
  DocumentExpiry: { icon: 'mdi:file-document-outline', label: 'Document expiry' },
};

function RemindersPanel({ overview, isLoading, links }: PanelProps) {
  const [expanded, setExpanded] = useState(false);
  const reminders = overview?.reminders ?? [];
  const visible = expanded ? reminders : reminders.slice(0, 3);

  return (
    <TransportDashboardPanel
      title="Upcoming Reminders"
      icon="mdi:bell-outline"
      action={
        reminders.length > 3 ? (
          <Button
            size="small"
            color="inherit"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? 'Show less' : 'View all'}
          </Button>
        ) : undefined
      }
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!reminders.length}
        emptyMessage="No upcoming transport reminders."
        height={104}
      >
        <Scrollbar ariaLabel="Upcoming reminders list" sx={{ maxHeight: 250 }}>
          <Box
            component="ul"
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              overflow: 'hidden',
            }}
          >
            {visible.map((reminder) => {
              const meta = REMINDER_META[reminder.type];
              const href = links?.reminder?.(reminder);
              const title = reminder.description || meta?.label || 'Transport reminder';
              const due =
                reminder.dueDate <= (overview?.snapshotDate ?? overview?.serviceDate ?? '');
              const content = (
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ minHeight: 38, p: 0.75, minWidth: 0 }}
                >
                  <Iconify
                    icon={meta?.icon ?? 'mdi:bell-outline'}
                    width={18}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                    aria-hidden
                  />
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                    {title}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                  >
                    {reminder.entityName}
                  </Typography>
                  {due ? (
                    <Label color="warning">{fDate(reminder.dueDate)}</Label>
                  ) : (
                    <Typography variant="caption" sx={{ textAlign: 'right', flexShrink: 0 }}>
                      {fDate(reminder.dueDate)}
                    </Typography>
                  )}
                </Stack>
              );
              return (
                <Box
                  component="li"
                  key={reminder.id}
                  sx={{ '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' } }}
                >
                  {href ? (
                    <CardActionArea
                      component={Link}
                      href={href}
                      prefetch={false}
                      aria-label={`${title}: ${reminder.entityName}`}
                    >
                      {content}
                    </CardActionArea>
                  ) : (
                    content
                  )}
                </Box>
              );
            })}
          </Box>
        </Scrollbar>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

function QuickActionsPanel({ actions }: { actions: QuickAction[] }) {
  return (
    <TransportDashboardPanel title="Quick Actions" icon="mdi:lightning-bolt-outline">
      <Grid container spacing={1}>
        {actions.map((action) => (
          <Grid key={action.label} size={{ xs: 6, md: 4 }}>
            <Button
              component={Link}
              href={action.href}
              prefetch={false}
              fullWidth
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={action.icon} width={20} aria-hidden />}
              sx={{ minHeight: 42, height: 1, px: 1, textAlign: 'center', whiteSpace: 'normal' }}
            >
              {action.label}
            </Button>
          </Grid>
        ))}
      </Grid>
    </TransportDashboardPanel>
  );
}

const activityIcons: Record<string, string> = {
  request: 'mdi:file-document-outline',
  attendance: 'mdi:calendar-check-outline',
  seating: 'mdi:seat-passenger',
  route: 'mdi:map-marker-path',
  vehicle: 'mdi:bus',
  staff: 'mdi:account-outline',
  pricing: 'mdi:cash-clock',
  stop: 'mdi:map-marker-outline',
};

function RecentActivityPanel({
  overview,
  isLoading,
  activityHref,
}: Omit<PanelProps, 'links'> & Pick<TodayPanelProps, 'activityHref'>) {
  const [expanded, setExpanded] = useState(false);
  const rows = overview?.recentActivity ?? [];
  const serviceDate = overview?.serviceDate;
  const hasActivityAction = Boolean(
    activityHref && rows.some((row) => row.target && activityHref(row.target))
  );
  const columns = useMemo<IColumn[]>(
    () =>
      (
        [
          {
            id: 'activity',
            label: 'Activity',
            width: '34%',
            rowHeader: true,
            render: (value, row) => (
              <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                <Iconify
                  icon={activityIcons[row.target?.kind as string] ?? 'mdi:history'}
                  width={18}
                  aria-hidden
                  sx={{ color: 'text.secondary', flexShrink: 0 }}
                />
                <TableOverflowText variant="body2">{value}</TableOverflowText>
              </Stack>
            ),
          },
          {
            id: 'details',
            label: 'Details',
            width: '38%',
            render: (value) => <TableOverflowText variant="body2">{value}</TableOverflowText>,
          },
          {
            id: 'occurredAt',
            label: 'Time',
            width: '25%',
            render: (value) => (
              <Typography variant="body2">
                {fDate(value, 'YYYY-MM-DD') === serviceDate ? fTime(value) : fDateTime(value)}
              </Typography>
            ),
          },
          ...(activityHref && hasActivityAction
            ? [
                {
                  id: 'action',
                  label: '',
                  visibilityLabel: 'Action',
                  width: 40,
                  render: (_, row) => (
                    <DashboardActionLink
                      href={row.target ? activityHref(row.target) : undefined}
                      label={`Open ${row.activity} record`}
                    />
                  ),
                } satisfies IColumn,
              ]
            : []),
        ] satisfies IColumn[]
      ).map((column) => ({ ...column, isSort: false, isFilter: false })),
    [activityHref, hasActivityAction, serviceDate]
  );
  return (
    <TransportDashboardPanel
      title="Recent Activity"
      icon="mdi:history"
      action={
        rows.length > 3 ? (
          <Button
            size="small"
            color="inherit"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? 'Show less' : 'View all'}
          </Button>
        ) : undefined
      }
    >
      <DashboardPanelBody
        available={overview?.recentActivity != null}
        isLoading={isLoading}
        empty={!rows.length}
        emptyMessage="No recent transport activity for this selection."
        height={135}
      >
        <CustomizableTable
          tableId="transport-dashboard-recent-activity"
          variant="embedded"
          columns={columns}
          data={expanded ? rows : rows.slice(0, 3)}
          getRowKey={(row) => row.id}
          showToolbar={false}
          isPagination={false}
          isFilter={false}
          isSearch={false}
          isShowedDense={false}
          noDataText="No recent transport activity for this selection."
          tableContainerProps={{
            sx: {
              '& .MuiTable-root': { minWidth: 430 },
              '& .MuiTableCell-head, & .MuiTableCell-body:not([colspan])': { px: 1, py: 0.75 },
            },
          }}
        />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function TransportDashboardTodayPanels({
  overview,
  isLoading,
  links,
  direction,
  tasks,
  tasksLoading,
  onOpenTask,
  onRetryTasks,
  quickActions = [],
  activityHref,
  metricActions,
}: TodayPanelProps) {
  const loading = isLoading && !overview;
  return (
    <Stack spacing={1.5} aria-busy={loading}>
      <DashboardTotals
        overview={overview}
        isLoading={loading}
        links={links}
        metricActions={metricActions}
      />
      <Grid container spacing={1.5} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 8, xl: 7 }} sx={{ minWidth: 0 }}>
          <OperationsPanel
            overview={overview}
            isLoading={loading}
            links={links}
            direction={direction}
          />
        </Grid>
        <Grid size={{ xs: 12, lg: 4, xl: 5 }} sx={{ minWidth: 0 }}>
          <AttentionPanel
            tasks={tasks}
            tasksLoading={tasksLoading}
            onOpenTask={onOpenTask}
            onRetryTasks={onRetryTasks}
          />
        </Grid>
        {quickActions.length > 0 && (
          <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
            <QuickActionsPanel actions={quickActions} />
          </Grid>
        )}
        <Grid size={{ xs: 12, lg: quickActions.length ? 6 : 12 }} sx={{ minWidth: 0 }}>
          <RemindersPanel overview={overview} isLoading={loading} links={links} />
        </Grid>
        <Grid size={12} sx={{ minWidth: 0 }}>
          <RecentActivityPanel
            overview={overview}
            isLoading={loading}
            activityHref={activityHref}
          />
        </Grid>
      </Grid>
    </Stack>
  );
}

export function TransportDashboardAnalyticsPanels({
  overview,
  isLoading,
  links,
  direction,
}: PanelProps & { direction: TransportDashboardDirection }) {
  const loading = isLoading && !overview;
  return (
    <Grid container spacing={1.5} alignItems="stretch" aria-busy={loading}>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <RouteCapacityPanel overview={overview} isLoading={loading} href={links?.routes} />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <DirectionUtilizationPanel
          overview={overview}
          isLoading={loading}
          href={links?.routes}
          direction={direction}
        />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <AttendanceTrendPanel overview={overview} isLoading={loading} />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <MostUsedStopsPanel overview={overview} isLoading={loading} href={links?.stops} />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <ZoneDemandPanel overview={overview} isLoading={loading} direction={direction} />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <SeatAllocationPanel
          overview={overview}
          isLoading={loading}
          href={links?.seating}
          direction={direction}
        />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <VehicleAvailabilityPanel overview={overview} isLoading={loading} href={links?.vehicles} />
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
        <MembershipGrowthPanel overview={overview} isLoading={loading} />
      </Grid>
    </Grid>
  );
}
