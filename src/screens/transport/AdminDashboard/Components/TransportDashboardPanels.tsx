'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import CustomTooltip from 'src/components/custom-tooltip';
import { formatWallClockTime } from 'src/utils/time-of-day';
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
  Alert,
  Stack,
  Button,
  Select,
  Skeleton,
  MenuItem,
  IconButton,
  Typography,
  CardActionArea,
} from '@mui/material';

import {
  DashboardViewAll,
  DashboardPanelBody,
  TransportDashboardPanel,
} from './TransportDashboardPanel';
import {
  ZoneDemandPanel,
  RouteCapacityPanel,
  MostUsedStopsPanel,
  AttendanceTrendPanel,
  DirectionUtilizationPanel,
} from './TransportDashboardCharts';

type Overview = TransportDashboardOverview;
type Operation = Overview['operations'][number];
type Reminder = Overview['reminders'][number];
type AttentionKey = keyof Overview['attention'];

export type DashboardActionLinks = {
  operations?: (direction: 'Both' | Operation['direction']) => string | undefined;
  operation?: (operation: Operation) => string | undefined;
  attention?: Partial<Record<AttentionKey, string>>;
  reminder?: (item: Reminder) => string | undefined;
  stops?: string;
  members?: string;
  staff?: string;
  vehicles?: string;
  routes?: string;
};

type PanelProps = { overview?: Overview; isLoading: boolean; links?: DashboardActionLinks };

function DashboardTotals({ overview, isLoading, links }: PanelProps) {
  const totals = overview?.totals;
  const metrics = [
    {
      title: 'Total Members',
      icon: 'mdi:account-group-outline',
      value: totals?.members,
      detail:
        totals &&
        `${fNumber(totals.studentMembers)} students · ${fNumber(totals.employeeMembers)} staff riders`,
      href: links?.members,
      action: 'View approved transport requests',
    },
    {
      title: 'Total Staff',
      icon: 'mdi:account-outline',
      value: totals?.staff,
      detail: totals && `${fNumber(totals.assignedDrivers)} assigned drivers`,
      href: links?.staff,
      action: 'View total staff',
    },
    {
      title: 'Total Vehicles',
      icon: 'mdi:bus',
      value: totals?.vehicles,
      detail:
        totals &&
        `${fNumber(totals.activeVehicles)} active · ${fNumber(totals.maintenanceVehicles)} in maintenance`,
      href: links?.vehicles,
      action: 'View total vehicles',
    },
    {
      title: 'Total Routes',
      icon: 'mdi:map-marker-path',
      value: totals?.routes,
      detail:
        totals &&
        `${fNumber(totals.publishedRoutes)} published · ${fNumber(totals.draftRoutes)} draft`,
      href: links?.routes,
      action: 'View total routes',
    },
  ];

  return (
    <Grid container spacing={1.5} aria-label="Transport dashboard totals">
      {metrics.map((metric) => (
        <Grid key={metric.title} size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card
            variant="outlined"
            aria-busy={isLoading}
            sx={{
              p: 1.5,
              minHeight: 84,
              height: 1,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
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
            <DashboardActionLink href={totals ? metric.href : undefined} label={metric.action} />
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

function timeLabel(value: string | null) {
  return value ? formatWallClockTime(value) : '—';
}

function OperationsPanel({ overview, isLoading, links }: PanelProps) {
  const [direction, setDirection] = useState<'Both' | Operation['direction']>('Both');
  const [expanded, setExpanded] = useState(false);
  const operations = (overview?.operations ?? []).filter(
    (item) => direction === 'Both' || item.direction === direction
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
            width: '20%',
            rowHeader: true,
            render: (value, row) => {
              const href = operationLink?.(row as Operation);
              const text = <TableOverflowText variant="body2">{value}</TableOverflowText>;
              return href ? (
                <Box
                  component={Link}
                  href={href}
                  prefetch={false}
                  sx={{
                    display: 'block',
                    minWidth: 0,
                    color: 'text.primary',
                    textDecoration: 'underline',
                    textUnderlineOffset: 2,
                  }}
                >
                  {text}
                </Box>
              ) : (
                text
              );
            },
          },
          {
            id: 'startTime',
            label: 'Timing',
            width: '28%',
            render: (_, row) => (
              <TableOverflowText variant="body2">{`${timeLabel(row.startTime)} – ${timeLabel(row.endTime)}`}</TableOverflowText>
            ),
          },
          {
            id: 'vehicle',
            label: 'Vehicle',
            width: '15%',
            render: (_, row) => (
              <TableOverflowText variant="body2">{row.vehicle ?? 'Unassigned'}</TableOverflowText>
            ),
          },
          {
            id: 'driver',
            label: 'Driver',
            width: '17%',
            render: (_, row) => (
              <TableOverflowText variant="body2">{row.driver ?? 'Unassigned'}</TableOverflowText>
            ),
          },
          {
            id: 'status',
            label: 'Attendance',
            width: '20%',
            render: (_, row) => {
              const value = row.status;
              if (value == null)
                return (
                  <Typography variant="caption" color="text.secondary">
                    Unavailable
                  </Typography>
                );
              if (value === 'Completed')
                return (
                  <Label
                    color="success"
                    startIcon={<Iconify icon="mdi:check-circle-outline" width={14} />}
                  >
                    Completed
                  </Label>
                );
              if (value === 'InProgress')
                return (
                  <Label color="info" startIcon={<Iconify icon="mdi:progress-clock" width={14} />}>
                    In progress
                  </Label>
                );
              return (
                <Label color="default" startIcon={<Iconify icon="mdi:calendar-clock" width={14} />}>
                  Scheduled
                </Label>
              );
            },
          },
        ] satisfies IColumn[]
      ).map((column) => ({ ...column, isSort: false, isFilter: false })),
    [operationLink]
  );

  return (
    <TransportDashboardPanel
      title="Today's Operations"
      icon="mdi:calendar-clock-outline"
      action={
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Select
            value={direction}
            onChange={(event) => setDirection(event.target.value)}
            size="small"
            inputProps={{ 'aria-label': 'Today operations service' }}
            sx={{
              width: 102,
              flexShrink: 0,
              minHeight: { xs: 40, sm: 32 },
              '& .MuiSelect-select': { py: 0.5 },
            }}
          >
            <MenuItem value="Both">Both</MenuItem>
            <MenuItem value="Pickup">Pickup</MenuItem>
            <MenuItem value="Drop">Drop</MenuItem>
          </Select>
          {operationsHref ? (
            <DashboardViewAll href={operationsHref} label="View all today's operations" />
          ) : (
            operations.length > 5 && (
              <Button
                size="small"
                color="inherit"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
              >
                {expanded ? 'Show less' : 'View all'}
              </Button>
            )
          )}
        </Stack>
      }
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        emptyMessage="No services scheduled today."
        height={244}
      >
        <CustomizableTable
          tableId="transport-dashboard-operations"
          variant="embedded"
          columns={columns}
          data={expanded ? operations : operations.slice(0, 5)}
          getRowKey={(row) => row.id}
          showToolbar={false}
          isPagination={false}
          isFilter={false}
          isSearch={false}
          isShowedDense={false}
          noDataText="No services scheduled for this selection today."
          wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
          tableContainerProps={{
            sx: {
              '& .MuiTable-root': { tableLayout: 'fixed', minWidth: 540 },
              '& .MuiTableCell-head, & .MuiTableCell-body:not([colspan])': {
                px: 0.75,
                py: 0.5,
                whiteSpace: 'nowrap',
              },
            },
          }}
        />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

const ATTENTION_ITEMS: {
  key: AttentionKey;
  icon: string;
  title: string;
  label: (count: number) => string;
  action: string;
}[] = [
  {
    key: 'flaggedRiders',
    icon: 'mdi:alert-outline',
    title: 'Flagged riders',
    label: (count) => `${fNumber(count)} flagged ${count === 1 ? 'rider' : 'riders'}`,
    action: 'Review attendance',
  },
  {
    key: 'unmarkedStudents',
    icon: 'mdi:calendar-check-outline',
    title: 'Unmarked student attendance',
    label: (count) =>
      `${fNumber(count)} ${count === 1 ? 'student' : 'students'} with unmarked attendance`,
    action: 'Review attendance',
  },
  {
    key: 'assignmentGaps',
    icon: 'mdi:link-variant-off',
    title: 'Assignment gaps',
    label: (count) => `${fNumber(count)} assignment ${count === 1 ? 'gap' : 'gaps'}`,
    action: 'Review routes',
  },
  {
    key: 'pendingRequests',
    icon: 'mdi:file-document-outline',
    title: 'Pending requests',
    label: (count) => `${fNumber(count)} pending ${count === 1 ? 'request' : 'requests'}`,
    action: 'Review requests',
  },
  {
    key: 'expiringDocuments',
    icon: 'mdi:calendar-alert-outline',
    title: 'Documents expiring or expired',
    label: (count) =>
      `${fNumber(count)} ${count === 1 ? 'document' : 'documents'} expiring or expired`,
    action: 'Review documents',
  },
  {
    key: 'farePending',
    icon: 'mdi:cash-clock',
    title: 'Fare setup pending',
    label: (count) =>
      `${fNumber(count)} ${count === 1 ? 'route' : 'routes'} with fare setup pending`,
    action: 'Review pricing',
  },
];

function AttentionPanel({ overview, isLoading, links }: PanelProps) {
  const attention = overview?.attention;
  const items = ATTENTION_ITEMS.flatMap((item) => {
    const count = attention?.[item.key];
    return count != null && count > 0 ? [{ ...item, count }] : [];
  });
  const attendanceUnavailable = overview != null && !overview.attendanceAvailable;

  return (
    <TransportDashboardPanel title="Needs Attention" icon="mdi:clipboard-alert-outline">
      <DashboardPanelBody
        available={Boolean(attention)}
        isLoading={isLoading}
        empty={!items.length && !attendanceUnavailable}
        emptyMessage="No transport items need attention."
        height={244}
      >
        <Scrollbar ariaLabel="Needs attention list" sx={{ maxHeight: 244 }}>
          <Box
            component="ul"
            aria-label="Work needing attention"
            sx={{ m: 0, pl: 0, pr: 1.5, listStyle: 'none' }}
          >
            {items.map((item) => {
              const href = links?.attention?.[item.key];
              const label = item.label(item.count);
              return (
                <Box
                  component="li"
                  key={item.key}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: '36px minmax(0, 1fr) auto 44px',
                      sm: '36px minmax(0, 1fr) auto 36px',
                    },
                    gap: 1,
                    alignItems: 'center',
                    borderTop: 1,
                    borderColor: 'divider',
                    minHeight: 51,
                    py: 0.75,
                  }}
                >
                  <Box
                    aria-hidden
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 36,
                      height: 36,
                      borderRadius: 0.75,
                      bgcolor: 'background.neutral',
                      color: 'text.secondary',
                    }}
                  >
                    <Iconify icon={item.icon} width={20} />
                  </Box>
                  <Typography variant="subtitle2">{item.title}</Typography>
                  <Typography
                    variant="subtitle1"
                    textAlign="right"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fNumber(item.count)}
                  </Typography>
                  {href && (
                    <CustomTooltip title={item.action} describeChild>
                      <IconButton
                        component={Link}
                        href={href}
                        prefetch={false}
                        size="small"
                        aria-label={`${item.action}: ${label}`}
                        sx={{
                          width: { xs: 44, sm: 36 },
                          height: { xs: 44, sm: 36 },
                          color: 'text.secondary',
                          flexShrink: 0,
                        }}
                      >
                        <Iconify icon={GlobalIcons.arrowRight} width={20} aria-hidden />
                      </IconButton>
                    </CustomTooltip>
                  )}
                </Box>
              );
            })}
            {attendanceUnavailable && (
              <Typography component="li" variant="caption" color="text.secondary">
                Attendance alerts unavailable.
              </Typography>
            )}
          </Box>
        </Scrollbar>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

const REMINDER_META: Record<Reminder['type'], { icon: string; label: string }> = {
  ServiceDue: { icon: 'mdi:bus', label: 'Service due' },
  LicenceExpiry: { icon: 'mdi:card-account-details-outline', label: 'Licence expiry' },
  DocumentExpiry: { icon: 'mdi:file-document-outline', label: 'Document expiry' },
};

function RemindersPanel({ overview, isLoading, links }: PanelProps) {
  const [expanded, setExpanded] = useState(false);
  const reminders = overview?.reminders ?? [];
  const visible = expanded ? reminders : reminders.slice(0, 4);

  return (
    <TransportDashboardPanel
      title="Upcoming Reminders"
      icon="mdi:calendar-clock-outline"
      action={
        reminders.length > 4 ? (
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
        height={262}
      >
        <Scrollbar
          ariaLabel="Upcoming reminders list"
          sx={{ height: 262, maxHeight: 262, flexShrink: 0 }}
        >
          <Stack spacing={1} sx={{ pr: 1.5 }}>
            {visible.map((reminder) => {
              const meta = REMINDER_META[reminder.type];
              const href = links?.reminder?.(reminder);
              const title = reminder.description || meta.label;
              const content = (
                <Stack direction="row" alignItems="center" spacing={1} sx={{ p: 1, minWidth: 0 }}>
                  <Iconify
                    icon={meta.icon}
                    width={20}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                    aria-hidden
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2">{title}</Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {reminder.entityName}
                    </Typography>
                  </Box>
                  <Typography variant="caption" sx={{ textAlign: 'right', flexShrink: 0 }}>
                    {fDate(reminder.dueDate)}
                  </Typography>
                </Stack>
              );
              return (
                <Box key={reminder.id} sx={{ bgcolor: 'background.neutral', borderRadius: 1 }}>
                  {href ? (
                    <CardActionArea
                      component={Link}
                      href={href}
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
          </Stack>
        </Scrollbar>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

type TransportDashboardPanelsProps = PanelProps & {
  isFetching?: boolean;
  error?: boolean;
  onRetry: () => void;
};

export function TransportDashboardPanels({
  overview,
  isLoading,
  isFetching,
  error,
  onRetry,
  links,
}: TransportDashboardPanelsProps) {
  const loading = isLoading && !overview;

  return (
    <Stack spacing={1.5} aria-busy={isFetching || loading}>
      {error && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          {overview
            ? 'Could not refresh the dashboard. Showing the last available data.'
            : 'Unable to load the transport dashboard.'}
        </Alert>
      )}
      <DashboardTotals overview={overview} isLoading={loading} links={links} />
      <Grid container spacing={1.5}>
        <Grid size={{ xs: 12, lg: 7 }} sx={{ minWidth: 0 }}>
          <OperationsPanel overview={overview} isLoading={loading} links={links} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }} sx={{ minWidth: 0 }}>
          <AttentionPanel overview={overview} isLoading={loading} links={links} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <RouteCapacityPanel overview={overview} isLoading={loading} href={links?.routes} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <DirectionUtilizationPanel overview={overview} isLoading={loading} href={links?.routes} />
        </Grid>
        <Grid size={{ xs: 12, lg: 7 }} sx={{ minWidth: 0 }}>
          <AttendanceTrendPanel overview={overview} isLoading={loading} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }} sx={{ minWidth: 0 }}>
          <RemindersPanel overview={overview} isLoading={loading} links={links} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <MostUsedStopsPanel overview={overview} isLoading={loading} href={links?.stops} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
          <ZoneDemandPanel overview={overview} isLoading={loading} />
        </Grid>
      </Grid>
    </Stack>
  );
}
