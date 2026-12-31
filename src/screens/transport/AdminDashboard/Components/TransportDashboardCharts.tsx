import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';
import type {
  TransportDashboardDirection,
  TransportDashboardPhase2Data,
} from 'src/redux/transport/dashboard-phase2-api';

import { useState } from 'react';
import { fDate } from 'src/utils/format-time';
import { Scrollbar } from 'src/components/scrollbar';
import { Chart, useChart } from 'src/components/chart';
import CustomTooltip from 'src/components/custom-tooltip';
import { useTheme, keyframes } from '@mui/material/styles';
import { fNumber, fPercent } from 'src/utils/format-number';
import {
  Box,
  Stack,
  Typography,
  ToggleButton,
  useMediaQuery,
  LinearProgress,
  ToggleButtonGroup,
} from '@mui/material';

import {
  DashboardViewAll,
  DashboardPanelBody,
  TransportDashboardPanel,
} from './TransportDashboardPanel';

type ChartPanelProps = {
  overview?: TransportDashboardPhase2Data;
  isLoading: boolean;
};

type LinkedChartPanelProps = ChartPanelProps & {
  href?: string;
};

const BAR_HEIGHT = 240;
const DEMAND_HEIGHT = 250;
const UTILIZATION_LABEL_HEIGHT = 24;
const UTILIZATION_PLOT_LEFT = 52;
const UTILIZATION_PLOT_RIGHT = 12;
const revealCapacity = keyframes({ from: { transform: 'translateX(-100%)' } });
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  p: 0,
  m: 0,
} as const;

function sortedCapacityRoutes(overview?: Pick<TransportDashboardOverview, 'routeCapacity'>) {
  return (overview?.routeCapacity ?? [])
    .slice()
    .sort(
      (a, b) =>
        (b.usagePercent ?? -1) - (a.usagePercent ?? -1) || a.routeName.localeCompare(b.routeName)
    );
}

function useDashboardChartAnimation() {
  return useMediaQuery('(prefers-reduced-motion: reduce)') ? false : { duration: 300 };
}

function SnapshotDate({ date }: { date?: string | null }) {
  return date ? (
    <Typography variant="caption" color="text.secondary" sx={{ mt: 'auto', pt: 1 }}>
      As of {fDate(date)}
    </Typography>
  ) : null;
}

export function RouteCapacityPanel({ overview, isLoading, href }: LinkedChartPanelProps) {
  const routes = sortedCapacityRoutes(overview);

  return (
    <TransportDashboardPanel
      title="Route Capacity"
      icon="mdi:seat-passenger"
      help="Shows the percentage of configured seats assigned on each route for the selected scope. Amber indicates 90% capacity use or higher."
      action={<DashboardViewAll href={href} label="View all routes for capacity" />}
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!routes.length}
        emptyMessage="No routes with capacity information."
        height={BAR_HEIGHT}
      >
        <Scrollbar sx={{ maxHeight: BAR_HEIGHT }}>
          <Stack spacing={1.5} sx={{ py: 1, pr: 1.5 }}>
            {routes.map((route) => {
              const percentage = route.usagePercent;
              const color =
                percentage !== null && percentage >= 90
                  ? 'warning.main'
                  : percentage !== null && percentage >= 50
                    ? 'primary.main'
                    : 'primary.light';

              return (
                <Stack key={route.routeId} direction="row" spacing={1.5} alignItems="center">
                  <CustomTooltip title={route.routeName} arrow>
                    <Typography
                      variant="body2"
                      tabIndex={0}
                      noWrap
                      sx={{ width: '27%', minWidth: 0 }}
                    >
                      {route.routeName}
                    </Typography>
                  </CustomTooltip>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {percentage === null ? (
                      <Typography variant="caption" color="text.secondary">
                        Capacity unavailable
                      </Typography>
                    ) : (
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, Math.max(0, percentage))}
                        aria-label={`${route.routeName} seat capacity`}
                        aria-valuetext={`${fPercent(percentage)} used, ${fNumber(route.occupiedSeats)} of ${fNumber(route.capacity)} seats`}
                        sx={{
                          height: 10,
                          borderRadius: 1,
                          bgcolor: 'background.neutral',
                          '& .MuiLinearProgress-bar': {
                            bgcolor: color,
                            borderRadius: 1,
                            animation: `${revealCapacity} 300ms ease-out`,
                          },
                          '@media (prefers-reduced-motion: reduce)': {
                            '& .MuiLinearProgress-bar': { animation: 'none', transition: 'none' },
                          },
                        }}
                      />
                    )}
                  </Box>
                  <Typography
                    variant="body2"
                    fontWeight="medium"
                    sx={{ minWidth: 50, textAlign: 'right' }}
                  >
                    {percentage !== null ? fPercent(percentage) : '—'}
                  </Typography>
                </Stack>
              );
            })}
          </Stack>
        </Scrollbar>
        <SnapshotDate date={overview?.snapshotDate} />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function DirectionUtilizationPanel({
  overview,
  isLoading,
  href,
  direction,
}: LinkedChartPanelProps & { direction: TransportDashboardDirection }) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const routes = sortedCapacityRoutes(overview).slice(0, 8);
  const series = [
    { name: 'Pickup', data: routes.map((route) => route.pickupOccupiedSeats) },
    { name: 'Drop', data: routes.map((route) => route.dropOccupiedSeats) },
  ].filter((item) => direction === 'Both' || item.name === direction);
  const available = series.some((item) => item.data.some((value) => value != null));
  const options = useChart({
    colors: series.map((item) =>
      item.name === 'Pickup' ? theme.vars.palette.grey[600] : theme.vars.palette.primary.main
    ),
    xaxis: { categories: routes.map((route) => route.routeName) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    dataLabels: { enabled: true, formatter: (value: number) => fNumber(value) },
    legend: { show: true, position: 'top' },
    highcharts: {
      chart: {
        animation: false,
        marginLeft: UTILIZATION_PLOT_LEFT,
        marginRight: UTILIZATION_PLOT_RIGHT,
        marginBottom: 4,
      },
      plotOptions: { series: { animation, states: { inactive: { opacity: 1 } } } },
      tooltip: {
        formatter: null,
        shared: true,
        useHTML: false,
        padding: 8,
        headerFormat: '<b>{point.key}</b><br/>',
        pointFormat:
          '{series.name}: <b>{point.y:,.0f}</b> {#eq point.y 1}member{else}members{/eq}<br/>',
      },
      xAxis: { labels: { enabled: false }, title: { text: null } },
      yAxis: { allowDecimals: false, title: { text: 'Members' } },
    },
  });

  return (
    <TransportDashboardPanel
      title="Pickup / Drop Utilization"
      icon="mdi:chart-bar"
      help="Compares the number of assigned students and staff taking pickup and drop for the eight routes with highest utilization."
      action={<DashboardViewAll href={href} label="View all routes for utilization" />}
    >
      <DashboardPanelBody
        available={Boolean(overview) && (!routes.length || available)}
        isLoading={isLoading}
        empty={!routes.length}
        emptyMessage="No pickup or drop member information."
        unavailableMessage="Pickup or drop utilization information unavailable."
        height={BAR_HEIGHT}
      >
        <Chart
          type="bar"
          height={BAR_HEIGHT - UTILIZATION_LABEL_HEIGHT}
          options={options}
          series={series}
        />
        {/* Match the chart plot's explicit margins so React labels align with the column groups. */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: `repeat(${routes.length}, minmax(0, 1fr))`,
            pl: `${UTILIZATION_PLOT_LEFT}px`,
            pr: `${UTILIZATION_PLOT_RIGHT}px`,
            alignItems: 'center',
            height: UTILIZATION_LABEL_HEIGHT,
          }}
        >
          {routes.map((route) => (
            <CustomTooltip key={route.routeId} title={route.routeName} arrow placement="bottom">
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                tabIndex={0}
                sx={{ px: 0.25, minWidth: 0, textAlign: 'center' }}
              >
                {route.routeName}
              </Typography>
            </CustomTooltip>
          ))}
        </Box>
        <Box component="ul" sx={visuallyHidden}>
          {routes.map((route, index) => (
            <li key={route.routeId}>
              {route.routeName}:{' '}
              {series
                .map(
                  (item) =>
                    `${item.name} ${item.data[index] == null ? 'unavailable' : `${fNumber(item.data[index])} members`}`
                )
                .join(', ')}
            </li>
          ))}
        </Box>
        <SnapshotDate date={overview?.snapshotDate} />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

type Period = keyof TransportDashboardOverview['attendance'];

export function AttendanceTrendPanel({ overview, isLoading }: ChartPanelProps) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const [period, setPeriod] = useState<Period>('weekly');
  const buckets = overview?.attendance[period] ?? [];
  const series = [
    { name: 'Started', data: buckets.map((bucket) => bucket.started) },
    { name: 'Completed', data: buckets.map((bucket) => bucket.completed) },
  ];
  const options = useChart({
    colors: [theme.vars.palette.grey[600], theme.vars.palette.primary.main],
    xaxis: { categories: buckets.map((bucket) => bucket.label) },
    yaxis: { min: 0 },
    dataLabels: { enabled: buckets.length < 15 },
    markers: { size: 3 },
    legend: { show: true, position: 'top', horizontalAlign: 'center' },
    highcharts: {
      chart: { animation: false },
      yAxis: { allowDecimals: false, title: { text: 'Recorded services' } },
      plotOptions: { series: { animation } },
    },
  });

  return (
    <TransportDashboardPanel
      title="Recorded Attendance"
      icon="mdi:calendar-check-outline"
      action={
        <ToggleButtonGroup
          exclusive
          size="small"
          value={period}
          aria-label="Recorded attendance period"
          onChange={(_, value: Period | null) => {
            if (value) setPeriod(value);
          }}
        >
          <ToggleButton value="daily">Daily</ToggleButton>
          <ToggleButton value="weekly">Weekly</ToggleButton>
          <ToggleButton value="monthly">Monthly</ToggleButton>
        </ToggleButtonGroup>
      }
    >
      <DashboardPanelBody
        available={Boolean(overview?.attendanceAvailable)}
        isLoading={isLoading}
        empty={!buckets.some((bucket) => bucket.started > 0 || bucket.completed > 0)}
        emptyMessage="No attendance records for this period."
        unavailableMessage="Attendance information unavailable."
        height={BAR_HEIGHT}
      >
        <Chart type="line" series={series} options={options} height={BAR_HEIGHT} />
        <Box component="ul" sx={visuallyHidden}>
          {buckets.map((bucket) => (
            <li key={bucket.label}>
              {bucket.label}, Completed {fNumber(bucket.completed)}, Started{' '}
              {fNumber(bucket.started)}
            </li>
          ))}
        </Box>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function MostUsedStopsPanel({ overview, isLoading, href }: LinkedChartPanelProps) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const stops = (overview?.mostUsedStops ?? []).filter((stop) => stop.studentCount > 0).slice(0, 5);
  const colors = [
    theme.palette.primary.dark,
    theme.palette.grey[600],
    theme.palette.grey[400],
    theme.palette.grey[300],
    theme.palette.grey[200],
  ];
  // Two horizontal groups keep the largest two stops above the remaining three.
  // Each tile and row retain their actual proportional share of the student count.
  const rows = [stops.slice(0, 2), stops.slice(2)].filter((row) => row.length > 0);
  const treePoints = rows.flatMap((row, rowIndex) => {
    const parent = `stop-row-${rowIndex}`;
    return [
      {
        id: parent,
        sortIndex: rowIndex,
        color: 'transparent',
        accessibility: { enabled: false },
      },
      ...row.map((stop, index) => {
        const color = colors[rowIndex * 2 + index];
        const textColor = theme.palette.getContrastText(color);
        return {
          id: `stop-${stop.stopId}`,
          parent,
          name: stop.stopName,
          value: stop.studentCount,
          sortIndex: index,
          color,
          custom: {
            countLabel: `${fNumber(stop.studentCount)} ${stop.studentCount === 1 ? 'student' : 'students'}`,
          },
          dataLabels: { color: textColor, style: { color: textColor } },
        };
      }),
    ];
  });
  const options = useChart({
    colors,
    dataLabels: { enabled: true },
    legend: { show: false },
    tooltip: { shared: false },
    highcharts: {
      chart: { animation: false, spacing: [4, 4, 4, 4] },
      // Treemap coordinates use a fixed 0–100 layout on both invisible axes.
      xAxis: {
        min: 0,
        max: 100,
        visible: false,
        startOnTick: false,
        endOnTick: false,
        tickPositions: [],
      },
      yAxis: {
        min: 0,
        max: 100,
        visible: false,
        startOnTick: false,
        endOnTick: false,
        tickPositions: [],
      },
      tooltip: {
        formatter: null,
        useHTML: false,
        padding: 8,
        headerFormat: '',
        pointFormat: '{point.name}<br/><b>{point.custom.countLabel}</b>',
      },
      series: [{ type: 'treemap', name: 'Students', data: treePoints }],
      plotOptions: {
        series: { animation, lineWidth: 0 },
        treemap: {
          layoutAlgorithm: 'stripes',
          layoutStartingDirection: 'horizontal',
          interactByLeaf: true,
          colorByPoint: false,
          borderColor: theme.vars.palette.background.paper,
          borderWidth: 2,
          borderRadius: 4,
          lineWidth: 0,
          levels: [
            { level: 1, borderWidth: 0, dataLabels: { enabled: false } },
            { level: 2, layoutStartingDirection: 'vertical' },
          ],
          states: {
            hover: { borderColor: theme.vars.palette.background.paper, borderWidth: 2 },
            inactive: { opacity: 1 },
          },
          dataLabels: {
            enabled: true,
            align: 'left',
            verticalAlign: 'middle',
            padding: 8,
            format: '{point.name}<br/><b>{point.custom.countLabel}</b>',
            crop: true,
            overflow: 'justify',
            style: {
              textOutline: 'none',
              fontSize: '13px',
              fontWeight: '500',
            },
          },
        },
      },
    },
  });

  return (
    <TransportDashboardPanel
      title="Most Used Stops"
      icon="mdi:map-marker-multiple-outline"
      help="Shows the five stops with the most distinct assigned students. Each student is counted once per stop."
      action={<DashboardViewAll href={href} label="View all stops" />}
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!stops.length}
        emptyMessage="No assigned students at transport stops."
        height={DEMAND_HEIGHT}
      >
        <Chart
          type="treemap"
          height={DEMAND_HEIGHT}
          series={[
            {
              name: 'Students',
              data: stops.map((stop) => ({ x: stop.stopName, y: stop.studentCount })),
            },
          ]}
          options={options}
        />
        <Box component="ul" sx={visuallyHidden}>
          {stops.map((stop) => (
            <li key={stop.stopId}>
              {stop.stopName}, {fNumber(stop.studentCount)}{' '}
              {stop.studentCount === 1 ? 'student' : 'students'}
            </li>
          ))}
        </Box>
        <SnapshotDate date={overview?.snapshotDate} />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function ZoneDemandPanel({
  overview,
  isLoading,
  direction,
}: ChartPanelProps & { direction: TransportDashboardDirection }) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const directionKey = direction === 'Both' ? 'both' : direction === 'Pickup' ? 'pickup' : 'drop';
  const zones = (overview?.zoneDemand[directionKey] ?? []).filter((zone) => zone.studentCount > 0);
  const options = useChart({
    colors: [theme.vars.palette.primary.main],
    xaxis: { categories: zones.map((zone) => zone.zoneName) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    dataLabels: { enabled: true, formatter: (value: number) => fNumber(value) },
    plotOptions: { bar: { horizontal: true, borderRadius: 3, barHeight: '58%' } },
    tooltip: { shared: false },
    highcharts: {
      chart: { animation: false },
      yAxis: { allowDecimals: false, title: { text: 'Students' } },
      plotOptions: { series: { animation } },
      tooltip: { formatter: null, valueSuffix: ' students' },
    },
  });

  return (
    <TransportDashboardPanel
      title="Zone-wise Transport Demand"
      icon="mdi:map-marker-radius-outline"
      help="Shows distinct assigned students in each zone for the selected direction. Both counts each student once per zone; students using different pickup and drop zones may appear in both zones."
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!zones.length}
        emptyMessage="No assigned students in zones for this direction."
        height={DEMAND_HEIGHT}
      >
        <Scrollbar ariaLabel="Zone demand chart" sx={{ maxHeight: DEMAND_HEIGHT }}>
          <Chart
            type="bar"
            series={[{ name: 'Students', data: zones.map((zone) => zone.studentCount) }]}
            options={options}
            height={Math.max(DEMAND_HEIGHT, zones.length * 32 + 64)}
          />
        </Scrollbar>
        <Box component="ul" sx={visuallyHidden}>
          {zones.map((zone) => (
            <li key={zone.zoneName}>
              {zone.zoneName}, {fNumber(zone.studentCount)} students
            </li>
          ))}
        </Box>
        <SnapshotDate date={overview?.snapshotDate} />
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}
