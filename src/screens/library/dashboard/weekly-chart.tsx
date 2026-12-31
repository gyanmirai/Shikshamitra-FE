import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';

import { useMemo } from 'react';
import { useTheme } from '@mui/material/styles';
import { formatDateOnly } from 'src/utils/date-only';
import { Chart, useChart } from 'src/components/chart';

type Point = LibraryDashboardOverview['weeklyCirculation'][number];

export default function WeeklyChart({ points }: { points: Point[] }) {
  const theme = useTheme();
  const series = useMemo(
    () => [
      { name: 'Issued', data: points.map((day) => day.issued) },
      { name: 'Returned', data: points.map((day) => day.returned) },
    ],
    [points]
  );
  const options = useChart({
    chart: { animations: { enabled: false }, toolbar: { show: false } },
    colors: [theme.palette.primary.dark, theme.palette.info.dark],
    highcharts: {
      accessibility: {
        screenReaderSection: {
          beforeChartFormat:
            '<h3>Daily issues and returns</h3><div>{typeDescription}</div><div>{xAxisDescription}</div><div>{yAxisDescription}</div>',
        },
      },
    },
    xaxis: { categories: points.map((day) => formatDateOnly(day.date, 'DD MMM')) },
    yaxis: { min: 0, title: { text: 'Books' } },
    dataLabels: { enabled: false },
    legend: { show: true, position: 'bottom' },
    tooltip: { shared: true, intersect: false },
  });
  return <Chart type="bar" series={series} options={options} height={222} />;
}
