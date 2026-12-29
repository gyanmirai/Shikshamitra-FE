import type {
  TransportDashboardDirection,
  TransportDashboardPhase2Data,
} from 'src/redux/transport/dashboard-phase2-api';

import { fDate } from 'src/utils/format-time';
import { useTheme } from '@mui/material/styles';
import { fNumber } from 'src/utils/format-number';
import { Chart, useChart } from 'src/components/chart';
import { Box, Stack, Typography, useMediaQuery } from '@mui/material';

import {
  DashboardViewAll,
  DashboardPanelBody,
  TransportDashboardPanel,
} from './TransportDashboardPanel';

type InsightProps = {
  overview?: TransportDashboardPhase2Data;
  isLoading: boolean;
  href?: string;
};
const CHART_HEIGHT = 240;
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

export function SeatAllocationPanel({
  overview,
  isLoading,
  href,
  direction,
}: InsightProps & { direction: TransportDashboardDirection }) {
  const theme = useTheme();
  const seats = overview?.seatAllocation;
  const animation = useMediaQuery('(prefers-reduced-motion: reduce)') ? false : { duration: 300 };
  const values = [seats?.assigned ?? 0, seats?.unassigned ?? 0];
  const labels = ['Assigned seats', 'Unassigned seats'];
  const colors = [theme.vars.palette.primary.main, theme.vars.palette.grey[400]];
  const options = useChart({
    labels,
    colors,
    legend: { show: false },
    plotOptions: { pie: { donut: { size: '72%', labels: { total: { show: false } } } } },
    tooltip: { shared: false },
    highcharts: {
      chart: { animation: false, spacing: [4, 4, 4, 4] },
      tooltip: { formatter: null, valueSuffix: ' seats' },
      plotOptions: {
        series: { animation },
        pie: {
          center: ['50%', '50%'],
          size: '100%',
          borderWidth: 1,
          borderColor: theme.vars.palette.background.paper,
        },
      },
    },
  });

  return (
    <TransportDashboardPanel
      title="Seat Allocation"
      icon="mdi:seat-passenger"
      help="Compares assigned student seats with seats required by eligible students for the selected route and direction. Both includes separate pickup and drop journey seat allocations."
      action={
        <DashboardViewAll href={href} label="View seat allocation details" text="View details" />
      }
    >
      <DashboardPanelBody
        available={seats != null}
        isLoading={isLoading}
        empty={seats?.required === 0}
        emptyMessage="No seats required for this selection."
        unavailableMessage="Seat allocation information unavailable."
        height={CHART_HEIGHT}
      >
        {seats && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems="center"
            justifyContent="center"
            spacing={1.5}
            sx={{ flex: 1, minWidth: 0 }}
          >
            <Box sx={{ position: 'relative', width: 1, minWidth: 0, maxWidth: 210, flex: 1 }}>
              <Chart type="donut" series={values} options={options} height={190} />
              <Stack
                alignItems="center"
                justifyContent="center"
                sx={{ position: 'absolute', inset: 0, textAlign: 'center', pointerEvents: 'none' }}
              >
                <Typography variant="h5" component="span">
                  {fNumber(seats.required)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Required seats
                </Typography>
              </Stack>
            </Box>
            <Stack
              component="ul"
              spacing={1.5}
              sx={{ width: { xs: 1, sm: 'auto' }, minWidth: 0, listStyle: 'none', p: 0, m: 0 }}
            >
              {labels.map((label, index) => (
                <Stack key={label} component="li" direction="row" alignItems="center" spacing={1}>
                  <Box
                    aria-hidden
                    sx={{
                      width: 12,
                      height: 12,
                      borderRadius: 0.5,
                      flexShrink: 0,
                      bgcolor: colors[index],
                    }}
                  />
                  <Typography
                    variant="subtitle2"
                    sx={{ minWidth: 32, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fNumber(values[index])}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {label}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ pt: 1 }}>
          {direction === 'Both'
            ? 'Pickup + Drop seat allocations'
            : `${direction} seat allocations`}
          {overview?.snapshotDate ? ` · As of ${fDate(overview.snapshotDate)}` : ''}
        </Typography>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function VehicleAvailabilityPanel({ overview, isLoading, href }: InsightProps) {
  const theme = useTheme();
  const animation = useMediaQuery('(prefers-reduced-motion: reduce)') ? false : { duration: 300 };
  const items = overview?.vehicleAvailability ?? [];
  const series = [
    { name: 'Active', data: items.map((item) => item.active) },
    { name: 'Maintenance', data: items.map((item) => item.maintenance) },
  ];
  const totalVehicles = items.reduce((sum, item) => sum + item.active + item.maintenance, 0);
  const options = useChart({
    colors: [theme.vars.palette.primary.main, theme.vars.palette.grey[400]],
    chart: { stacked: true },
    xaxis: { categories: items.map((item) => item.vehicleType) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    dataLabels: { enabled: true, formatter: (value: number) => (value ? fNumber(value) : '') },
    legend: { show: true, position: 'top', horizontalAlign: 'center' },
    plotOptions: { bar: { horizontal: true, borderRadius: 3, barHeight: '58%' } },
    highcharts: {
      chart: { animation: false },
      yAxis: { allowDecimals: false, title: { text: 'Vehicles' } },
      plotOptions: { series: { animation } },
      tooltip: { formatter: null, valueSuffix: ' vehicles' },
    },
  });
  return (
    <TransportDashboardPanel
      title="Vehicle Availability"
      icon="mdi:bus"
      help="Active vehicles and vehicles under maintenance by vehicle type for the selected fleet."
      action={<DashboardViewAll href={href} label="View vehicles" />}
    >
      <DashboardPanelBody
        available={overview?.vehicleAvailability != null}
        isLoading={isLoading}
        empty={!totalVehicles}
        emptyMessage="No active or maintenance vehicles for this selection."
        unavailableMessage="Vehicle availability information unavailable."
        height={CHART_HEIGHT}
      >
        <Typography variant="caption" color="text.secondary" textAlign="right">
          {fNumber(totalVehicles)} vehicles
        </Typography>
        <Chart type="bar" series={series} options={options} height={CHART_HEIGHT} />
        <Box component="ul" sx={visuallyHidden}>
          {items.map((item) => (
            <li key={item.vehicleType}>
              {item.vehicleType}: {fNumber(item.active)} active, {fNumber(item.maintenance)}{' '}
              maintenance
            </li>
          ))}
        </Box>
        {overview?.snapshotDate && (
          <Typography variant="caption" color="text.secondary">
            As of {fDate(overview.snapshotDate)}
          </Typography>
        )}
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}

export function MembershipGrowthPanel({ overview, isLoading }: Omit<InsightProps, 'href'>) {
  const theme = useTheme();
  const animation = useMediaQuery('(prefers-reduced-motion: reduce)') ? false : { duration: 300 };
  const points = overview?.membershipGrowth ?? [];
  const latest = points.at(-1);
  const options = useChart({
    colors: [theme.vars.palette.primary.main],
    xaxis: { categories: points.map((point) => point.label) },
    yaxis: { min: 0, labels: { formatter: (value: number) => fNumber(value) } },
    dataLabels: { enabled: points.length < 15, formatter: (value: number) => fNumber(value) },
    markers: { size: 3 },
    legend: { show: false },
    highcharts: {
      chart: { animation: false },
      yAxis: { allowDecimals: false, title: { text: 'Members' } },
      plotOptions: { series: { animation } },
      tooltip: { formatter: null, valueSuffix: ' members' },
    },
  });
  return (
    <TransportDashboardPanel
      title="Transport Membership Growth"
      icon="mdi:chart-line"
      help="Distinct active transport members at the end of each period, based on their effective membership dates."
    >
      <DashboardPanelBody
        available={overview?.membershipGrowth != null}
        isLoading={isLoading}
        empty={!points.some((point) => point.members > 0)}
        emptyMessage="No active member history for this period."
        unavailableMessage="Membership growth information unavailable."
        height={CHART_HEIGHT}
      >
        {latest && (
          <Typography variant="caption" color="text.secondary" textAlign="right">
            {fNumber(latest.members)} active members · {latest.label}
          </Typography>
        )}
        <Chart
          type="line"
          series={[{ name: 'Members', data: points.map((point) => point.members) }]}
          options={options}
          height={CHART_HEIGHT}
        />
        <Box component="ul" sx={visuallyHidden}>
          {points.map((point) => (
            <li key={point.label}>
              {point.label}: {fNumber(point.members)} members
            </li>
          ))}
        </Box>
      </DashboardPanelBody>
    </TransportDashboardPanel>
  );
}
