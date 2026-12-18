import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';

import { useState } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { Chart, useChart } from 'src/components/chart';
import CustomTooltip from 'src/components/custom-tooltip';
import { useTheme, keyframes } from '@mui/material/styles';
import { fNumber, fPercent } from 'src/utils/format-number';
import {
  Box,
  Stack,
  Select,
  MenuItem,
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
  overview?: TransportDashboardOverview;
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

function sortedCapacityRoutes(overview?: TransportDashboardOverview) {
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

export function RouteCapacityPanel({ overview, isLoading, href }: LinkedChartPanelProps) {
  const routes = sortedCapacityRoutes(overview);

  return (
    <TransportDashboardPanel
      title="Route Capacity"
      icon="mdi:seat-passenger"
      help="Shows the percentage of configured seats assigned on each route. Blue: below 50%, green: 50% to below 90%, amber: 90% or higher."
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
                    ? 'success.main'
                    : 'info.main';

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
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function DirectionUtilizationPanel({ overview, isLoading, href }: LinkedChartPanelProps) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const routes = sortedCapacityRoutes(overview).slice(0, 8);
  const series = [
    { name: 'Pickup', data: routes.map((route) => route.pickupOccupiedSeats) },
    { name: 'Drop', data: routes.map((route) => route.dropOccupiedSeats) },
  ];
  const available = routes.some(
    (route) => route.pickupOccupiedSeats != null || route.dropOccupiedSeats != null
  );
  const options = useChart({
    colors: [theme.vars.palette.grey[600], theme.vars.palette.primary.main],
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
      yAxis: { allowDecimals: false, title: { text: null } },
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
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!available}
        emptyMessage="No pickup or drop member information."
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
          {routes.map((route) => (
            <li key={route.routeId}>
              {route.routeName}, pickup{' '}
              {route.pickupOccupiedSeats == null
                ? 'unavailable'
                : `${fNumber(route.pickupOccupiedSeats)} ${route.pickupOccupiedSeats === 1 ? 'member' : 'members'}`}
              , drop{' '}
              {route.dropOccupiedSeats == null
                ? 'unavailable'
                : `${fNumber(route.dropOccupiedSeats)} ${route.dropOccupiedSeats === 1 ? 'member' : 'members'}`}
            </li>
          ))}
        </Box>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

type Period = keyof TransportDashboardOverview['attendance'];
const PERIOD_LABEL: Record<Period, string> = {
  daily: 'Last 7 days',
  weekly: 'Last 4 weeks',
  monthly: 'Current academic year',
};

export function AttendanceTrendPanel({ overview, isLoading }: ChartPanelProps) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const [period, setPeriod] = useState<Period>('daily');
  const buckets = overview?.attendance[period] ?? [];
  const series = [
    { name: 'Completed', data: buckets.map((bucket) => bucket.completed) },
    { name: 'Started', data: buckets.map((bucket) => bucket.started) },
  ];
  const options = useChart({
    colors: [theme.vars.palette.grey[600], theme.vars.palette.primary.main],
    xaxis: { categories: buckets.map((bucket) => bucket.label) },
    yaxis: { min: 0 },
    dataLabels: { enabled: true },
    legend: { show: true, position: 'bottom', horizontalAlign: 'center' },
    highcharts: {
      chart: { animation: false },
      yAxis: { allowDecimals: false, title: { text: null } },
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
      <Typography variant="caption" color="text.secondary">
        {PERIOD_LABEL[period]}
      </Typography>
      <DashboardPanelBody
        available={Boolean(overview?.attendanceAvailable)}
        isLoading={isLoading}
        empty={!buckets.some((bucket) => bucket.started > 0 || bucket.completed > 0)}
        emptyMessage="No attendance records for this period."
        unavailableMessage="Attendance information unavailable."
        height={BAR_HEIGHT}
      >
        <Chart type="bar" series={series} options={options} height={BAR_HEIGHT} />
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
    theme.palette.grey[600],
    theme.palette.grey[200],
    theme.palette.grey[300],
    theme.palette.grey[400],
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
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function ZoneDemandPanel({ overview, isLoading }: ChartPanelProps) {
  const theme = useTheme();
  const animation = useDashboardChartAnimation();
  const [direction, setDirection] =
    useState<keyof TransportDashboardOverview['zoneDemand']>('pickup');
  const zones = (overview?.zoneDemand[direction] ?? []).filter((zone) => zone.studentCount > 0);
  const total = zones.reduce((sum, zone) => sum + zone.studentCount, 0);
  const palette = [
    theme.vars.palette.primary.main,
    theme.vars.palette.grey[700],
    theme.vars.palette.grey[600],
    theme.vars.palette.grey[500],
    theme.vars.palette.grey[400],
    theme.vars.palette.grey[300],
  ];
  const colors = zones.map((_, index) => palette[index % palette.length]);
  const options = useChart({
    labels: zones.map((zone) => zone.zoneName),
    colors,
    legend: { show: false },
    plotOptions: {
      pie: { donut: { size: '72%', labels: { total: { show: false } } } },
    },
    tooltip: { shared: false },
    highcharts: {
      chart: { animation: false, spacing: [4, 4, 4, 4] },
      tooltip: { formatter: null, useHTML: false, padding: 8, valueSuffix: ' students' },
      plotOptions: {
        series: { animation },
        pie: {
          center: ['50%', '50%'],
          size: '100%',
          borderWidth: 2,
          borderColor: theme.vars.palette.background.paper,
        },
      },
    },
  });

  return (
    <TransportDashboardPanel
      title="Zone-wise Transport Demand"
      icon="mdi:map-marker-radius-outline"
      help="Shows distinct assigned students in each zone. Both counts each student once per zone; students using different pickup and drop zones can appear in both zones."
      action={
        <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
          <Select
            size="small"
            value={direction}
            sx={{ width: 112, minHeight: { xs: 40, sm: 32 }, '& .MuiSelect-select': { py: 0.5 } }}
            onChange={(event) => setDirection(event.target.value)}
            inputProps={{ 'aria-label': 'Zone demand direction' }}
          >
            <MenuItem value="pickup">Pickup</MenuItem>
            <MenuItem value="drop">Drop</MenuItem>
            <MenuItem value="both">Both</MenuItem>
          </Select>
        </Stack>
      }
    >
      <DashboardPanelBody
        available={Boolean(overview)}
        isLoading={isLoading}
        empty={!zones.length}
        emptyMessage="No assigned students in zones for this direction."
        height={DEMAND_HEIGHT}
      >
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1} alignItems="center">
          <Box
            sx={{ flex: 1, width: 1, maxWidth: DEMAND_HEIGHT, minWidth: 0, position: 'relative' }}
          >
            <Chart
              type="donut"
              series={zones.map((zone) => zone.studentCount)}
              options={options}
              height={DEMAND_HEIGHT}
            />
            <Stack
              alignItems="center"
              justifyContent="center"
              sx={{ position: 'absolute', inset: 0, textAlign: 'center', pointerEvents: 'none' }}
            >
              <Typography variant="h5" component="span">
                {fNumber(total)}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 100 }}>
                {direction === 'both' ? 'Student-zone count' : 'Students'}
              </Typography>
            </Stack>
          </Box>
          <Stack
            component="ul"
            spacing={1}
            sx={{ m: 0, p: 0, listStyle: 'none', minWidth: 0, width: { xs: 1, lg: '46%' } }}
          >
            {zones.map((zone, index) => (
              <Stack
                key={zone.zoneName}
                component="li"
                direction="row"
                spacing={1}
                alignItems="center"
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 12,
                    height: 12,
                    flexShrink: 0,
                    borderRadius: 0.5,
                    bgcolor: colors[index],
                  }}
                />
                <Typography variant="body2" sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
                  {zone.zoneName}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
                  {fNumber(zone.studentCount)} students
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Stack>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}
