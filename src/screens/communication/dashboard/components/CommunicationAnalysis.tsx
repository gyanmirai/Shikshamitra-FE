import type { ReactNode } from 'react';
import type { Theme } from '@mui/material/styles';
import type { CommunicationDeliveryPerformance } from 'src/redux/communication/communicationTypes';
import type { AnnouncementDashboardSummary } from 'src/redux/communication/dashboard/communicationDashboardApi';

import dayjs from 'dayjs';
import escape from 'lodash/escape';
import { useRouter } from 'next/navigation';
import { useTheme } from '@mui/material/styles';
import { Chart, useChart } from 'src/components/chart';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Grid, Alert, Button, Skeleton } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { CommunicationDeliveryOutcome } from 'src/redux/communication/communicationTypes';

import {
  deliveryShare,
  deliveryHistoryHref,
  formatDeliveryPeriod,
} from '../delivery-performance-utils';

export type DashboardSection<T> = {
  data?: T;
  isFetching: boolean;
  isError: boolean;
  forbidden?: boolean;
  retry: () => void;
};

type ChartValue = { label: string; value: number };
type ChartSeries = { name: string; data: (number | null)[] };

type CommunicationAnalysisProps = {
  canViewHistory: boolean;
  delivery?: DashboardSection<CommunicationDeliveryPerformance>;
  announcements?: DashboardSection<AnnouncementDashboardSummary>;
  schedules?: DashboardSection<{ meetings: number; events: number; states: ChartValue[] }>;
  appointments?: DashboardSection<{ counts: ChartValue[] }>;
  feedback?: DashboardSection<{ withFeedback: number; awaitingFeedback: number }>;
  groups?: DashboardSection<{
    items: { name: string; studentCount: number; employeeCount: number }[];
    totalCount: number;
  }>;
  periodLabel: string;
};

const chartHeight = 260;

const chartCards = {
  'Delivery activity': {
    icon: 'mdi:chart-bar',
    info: 'Daily recorded delivery attempts in the selected period, grouped by confirmed, exception and unconfirmed outcomes.',
  },
  'Delivery outcomes': {
    icon: 'mdi:chart-donut',
    info: 'Total delivery attempts by outcome in the selected period. Confirmed includes delivered, read, replied and acknowledged. Exceptions include failed, bounced and skipped.',
  },
  'Delivery attempts by channel': {
    icon: 'mdi:chart-bar-stacked',
    info: 'Recorded attempts by communication channel and outcome during the selected period.',
  },
  'Confirmed share by channel': {
    icon: 'mdi:chart-bar',
    info: 'Confirmed outcomes divided by all delivery attempts for each channel in the selected period. Channels with no attempts have no confirmed share.',
  },
  Announcements: {
    icon: 'mdi:bullhorn-outline',
    info: 'Publication and in-app engagement of permitted announcements in the selected activity period.',
  },
  'Announcements published': {
    icon: 'mdi:chart-bar',
    info: 'Number of permitted announcements published each day in the selected activity period.',
  },
  'Announcement engagement': {
    icon: 'mdi:chart-donut',
    info: 'In-app receipt records for fully accessible notices published in the selected period. Read and acknowledged receipt counts can overlap.',
  },
  'Meetings and events': {
    icon: 'mdi:calendar-clock-outline',
    info: 'Meeting and event occurrences starting in the selected activity period.',
  },
  'Meeting and event activity': {
    icon: 'mdi:chart-bar',
    info: 'Scheduled, ongoing and completed meeting and event occurrences starting in the selected period.',
  },
  'Meeting and event status': {
    icon: 'mdi:chart-donut',
    info: 'All visible occurrences starting in the selected period, including drafts and cancelled occurrences, grouped by status.',
  },
  'Appointment decisions': {
    icon: 'mdi:chart-donut',
    info: 'Permitted school appointment requests created during the selected period, grouped by their current request status.',
  },
  'Suggestion feedback': {
    icon: 'mdi:chart-donut',
    info: 'School suggestions submitted in the selected period, grouped by whether feedback has been sent or is still awaited.',
  },
  'Audience group membership': {
    icon: 'mdi:chart-bar-stacked',
    info: 'Student and employee membership for the first audience groups with available counts in the selected academic year. An individual can belong to multiple groups.',
  },
};

type ChartTitle = keyof typeof chartCards;

function ChartPanel({
  title,
  period,
  description,
  busy,
  children,
}: {
  title: ChartTitle;
  period: string;
  description?: string;
  busy?: boolean;
  children: ReactNode;
}) {
  const { icon, info } = chartCards[title];

  return (
    <Grid size={{ xs: 12, md: 6 }}>
      <FormSectionCard
        title={title}
        description={period}
        descriptionTooltip={description ? `${info} ${description}` : info}
        icon={icon}
        sx={{ height: 1, minWidth: 0 }}
      >
        <Box role="region" aria-label={title} aria-busy={busy} sx={{ minHeight: chartHeight }}>
          {children}
        </Box>
      </FormSectionCard>
    </Grid>
  );
}

function SourceCharts<T>({
  source,
  title,
  period,
  loadingTitles = [title],
  children,
}: {
  source?: DashboardSection<T>;
  title: ChartTitle;
  period: string;
  loadingTitles?: ChartTitle[];
  children: (data: T, busy: boolean) => ReactNode;
}) {
  if (!source) return null;

  if (!source.forbidden && !source.isError && source.data !== undefined)
    return children(source.data, source.isFetching);

  if (!source.forbidden && !source.isError && source.isFetching)
    return loadingTitles.map((loadingTitle) => (
      <ChartPanel key={loadingTitle} title={loadingTitle} period={period} busy>
        <Skeleton variant="rounded" height={chartHeight} aria-label={`Loading ${loadingTitle}`} />
      </ChartPanel>
    ));

  return (
    <ChartPanel title={title} period={period} busy={source.isFetching}>
      {source.forbidden ? (
        <Alert severity="warning">This information is unavailable in your permitted scope.</Alert>
      ) : source.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={source.retry}
              disabled={source.isFetching}
            >
              Retry
            </Button>
          }
        >
          {title} could not be loaded.
        </Alert>
      ) : (
        <EmptyContent title="Data unavailable" sx={{ minHeight: chartHeight }} />
      )}
    </ChartPanel>
  );
}

function NoChartActivity({ title }: { title: string }) {
  return <EmptyContent title={title} sx={{ minHeight: chartHeight, py: 4 }} />;
}

function ColumnsChart({
  categories,
  series,
  colors,
  horizontal = false,
  stacked = false,
  percentage = false,
  description,
  showZero = false,
  onSelect,
}: {
  categories: string[];
  series: ChartSeries[];
  colors?: string[];
  horizontal?: boolean;
  stacked?: boolean;
  percentage?: boolean;
  description?: string;
  showZero?: boolean;
  onSelect?: (index: number) => void;
}) {
  const theme = useTheme();
  const options = useChart({
    colors,
    chart: { stacked, animations: { enabled: false } },
    plotOptions: { bar: { horizontal, borderRadius: stacked ? 0 : 3, columnWidth: '65%' } },
    dataLabels: {
      enabled: !stacked,
      formatter: (value: number | null) =>
        value === null || (value === 0 && !showZero)
          ? ''
          : percentage
            ? fPercent(value)
            : fNumber(value),
    },
    xaxis: { categories: categories.map((label) => escape(label)) },
    yaxis: {
      min: 0,
      ...(percentage ? { max: 100 } : {}),
      labels: { formatter: (value: number) => (percentage ? fPercent(value) : fNumber(value)) },
    },
    legend: { show: series.length > 1, position: 'bottom', horizontalAlign: 'center' },
    highcharts: {
      accessibility: { enabled: true, description },
      exporting: { enabled: false },
      ...(onSelect && {
        plotOptions: {
          series: {
            cursor: 'pointer',
            point: {
              events: {
                click(this: { index: number }) {
                  // eslint-disable-next-line react/no-this-in-sfc -- Highcharts binds the selected point.
                  onSelect(this.index);
                },
              },
            },
          },
        },
      }),
      yAxis: { allowDecimals: percentage, title: { text: '' } },
      xAxis: {
        labels: {
          reserveSpace: true,
          ...(horizontal
            ? { style: { fontSize: theme.typography.pxToRem(11), textOverflow: 'ellipsis' } }
            : { rotation: 0 }),
        },
      },
      responsive: {
        rules: [
          {
            condition: { maxWidth: 360 },
            chartOptions: {
              legend: { layout: 'vertical', align: 'center' },
              ...(horizontal && { xAxis: { labels: { style: { width: '96px' } } } }),
            },
          },
        ],
      },
      ...(percentage && { tooltip: { valueSuffix: '%', valueDecimals: 1, formatter: null } }),
    },
  });

  return (
    <Chart
      type="bar"
      series={series}
      options={options}
      height={horizontal ? Math.max(chartHeight, categories.length * 42 + 55) : chartHeight}
    />
  );
}

function DonutChart({
  items,
  colors,
  totalLabel,
  description,
  onSelect,
}: {
  items: ChartValue[];
  colors: string[];
  totalLabel: string;
  description?: string;
  onSelect?: (index: number) => void;
}) {
  const options = useChart({
    labels: items.map(({ label }) => escape(label)),
    colors,
    chart: { animations: { enabled: false } },
    dataLabels: { enabled: true, formatter: (value: number) => (value > 0 ? fNumber(value) : '') },
    legend: { show: true, position: 'bottom', horizontalAlign: 'center' },
    plotOptions: {
      pie: { donut: { size: '70%', labels: { total: { show: true, label: totalLabel } } } },
    },
    highcharts: {
      accessibility: { enabled: true, description },
      exporting: { enabled: false },
      plotOptions: {
        pie: { showInLegend: true },
        ...(onSelect && {
          series: {
            cursor: 'pointer',
            point: {
              events: {
                click(this: { index: number }) {
                  // eslint-disable-next-line react/no-this-in-sfc -- Highcharts binds the selected point.
                  onSelect(this.index);
                },
              },
            },
          },
        }),
      },
    },
  });

  return (
    <Chart
      type="donut"
      options={options}
      series={items.map(({ value }) => value)}
      height={chartHeight}
    />
  );
}

function stateColor(theme: Theme, label: string) {
  switch (label.toLowerCase()) {
    case 'approved':
    case 'completed':
    case 'replied':
      return theme.palette.success.main;
    case 'pending':
    case 'awaiting feedback':
      return theme.palette.warning.main;
    case 'declined':
    case 'rejected':
    case 'failed':
      return theme.palette.error.main;
    case 'scheduled':
      return theme.palette.info.main;
    case 'ongoing':
      return theme.palette.primary.main;
    case 'draft':
      return theme.palette.grey[500];
    case 'cancelled':
      return theme.palette.grey[700];
    default:
      return theme.palette.text.secondary;
  }
}

export function CommunicationAnalysis({
  canViewHistory,
  delivery,
  announcements,
  schedules,
  appointments,
  feedback,
  groups,
  periodLabel,
}: CommunicationAnalysisProps) {
  const theme = useTheme();
  const router = useRouter();
  const outcomeColors = [
    theme.palette.success.main,
    theme.palette.error.main,
    theme.palette.grey[500],
  ];

  if (![delivery, announcements, schedules, appointments, feedback, groups].some(Boolean))
    return <EmptyContent title="No analysis available in this scope" sx={{ py: 3 }} />;

  return (
    <Grid container spacing={1.5} alignItems="stretch">
      <SourceCharts
        source={delivery}
        title="Delivery activity"
        period={periodLabel}
        loadingTitles={[
          'Delivery activity',
          'Delivery outcomes',
          'Delivery attempts by channel',
          'Confirmed share by channel',
        ]}
      >
        {(data, busy) => {
          const period = formatDeliveryPeriod(data);
          const outcomes = [
            { label: 'Confirmed', value: data.totals.confirmed },
            { label: 'Exceptions', value: data.totals.exceptions },
            { label: 'Other / unconfirmed', value: data.totals.unconfirmed },
          ];
          const channels = [...data.channels].sort((a, b) => b.attempts - a.attempts);
          const channelNames = channels.map((channel) => channelLabel(channel.channel));
          return (
            <>
              <ChartPanel title="Delivery activity" period={period} busy={busy}>
                {data.daily.some((day) => day.attempts > 0) ? (
                  <ColumnsChart
                    categories={data.daily.map(({ date }) => dayjs(date).format('D MMM'))}
                    series={[
                      { name: 'Confirmed', data: data.daily.map(({ confirmed }) => confirmed) },
                      { name: 'Exceptions', data: data.daily.map(({ exceptions }) => exceptions) },
                      {
                        name: 'Other / unconfirmed',
                        data: data.daily.map(({ unconfirmed }) => unconfirmed),
                      },
                    ]}
                    colors={outcomeColors}
                    stacked
                    description="Daily delivery attempts grouped by outcome."
                  />
                ) : (
                  <NoChartActivity title="No delivery activity in this period" />
                )}
              </ChartPanel>
              <ChartPanel
                title="Delivery outcomes"
                period={period}
                busy={busy}
                description={
                  canViewHistory ? 'Select an outcome to see its delivery history.' : undefined
                }
              >
                {data.totals.attempts > 0 ? (
                  <DonutChart
                    items={outcomes}
                    colors={outcomeColors}
                    totalLabel="Attempts"
                    onSelect={
                      canViewHistory
                        ? (index) => {
                            const outcome = [
                              CommunicationDeliveryOutcome.Confirmed,
                              CommunicationDeliveryOutcome.Exception,
                              CommunicationDeliveryOutcome.Unconfirmed,
                            ][index];
                            if (outcome !== undefined)
                              router.push(deliveryHistoryHref(data, outcome));
                          }
                        : undefined
                    }
                    description={
                      canViewHistory ? 'Select an outcome to see its delivery history.' : undefined
                    }
                  />
                ) : (
                  <NoChartActivity title="No delivery attempts in this period" />
                )}
              </ChartPanel>
              <ChartPanel
                title="Delivery attempts by channel"
                period={period}
                busy={busy}
                description={
                  canViewHistory ? 'Select a channel to see its delivery history.' : undefined
                }
              >
                {channels.some(({ attempts }) => attempts > 0) ? (
                  <ColumnsChart
                    categories={channelNames}
                    series={[
                      { name: 'Confirmed', data: channels.map(({ confirmed }) => confirmed) },
                      { name: 'Exceptions', data: channels.map(({ exceptions }) => exceptions) },
                      {
                        name: 'Other / unconfirmed',
                        data: channels.map(({ unconfirmed }) => unconfirmed),
                      },
                    ]}
                    colors={outcomeColors}
                    horizontal
                    stacked
                    onSelect={
                      canViewHistory
                        ? (index) => {
                            const channel = channels[index];
                            if (channel)
                              router.push(deliveryHistoryHref(data, undefined, channel.channel));
                          }
                        : undefined
                    }
                    description={
                      canViewHistory ? 'Select a channel to see its delivery history.' : undefined
                    }
                  />
                ) : (
                  <NoChartActivity title="No channel activity in this period" />
                )}
              </ChartPanel>
              <ChartPanel title="Confirmed share by channel" period={period} busy={busy}>
                {channels.some(({ attempts }) => attempts > 0) ? (
                  <ColumnsChart
                    categories={channelNames}
                    series={[
                      {
                        name: 'Confirmed share',
                        data: channels.map(({ confirmed, attempts }) =>
                          deliveryShare(confirmed, attempts)
                        ),
                      },
                    ]}
                    colors={[theme.palette.success.main]}
                    percentage
                    horizontal
                    showZero
                    onSelect={
                      canViewHistory
                        ? (index) => {
                            const channel = channels[index];
                            if (channel)
                              router.push(
                                deliveryHistoryHref(
                                  data,
                                  CommunicationDeliveryOutcome.Confirmed,
                                  channel.channel
                                )
                              );
                          }
                        : undefined
                    }
                  />
                ) : (
                  <NoChartActivity title="No channel activity in this period" />
                )}
              </ChartPanel>
            </>
          );
        }}
      </SourceCharts>

      <SourceCharts
        source={announcements}
        title="Announcements"
        period={periodLabel}
        loadingTitles={['Announcements published', 'Announcement engagement']}
      >
        {(data, busy) => {
          const period = formatDeliveryPeriod(data);
          return (
            <>
              <ChartPanel title="Announcements published" period={period} busy={busy}>
                {data.publishedDaily.some(({ count }) => count > 0) ? (
                  <ColumnsChart
                    categories={data.publishedDaily.map(({ date }) => dayjs(date).format('D MMM'))}
                    series={[
                      { name: 'Published', data: data.publishedDaily.map(({ count }) => count) },
                    ]}
                    colors={[theme.palette.primary.main]}
                  />
                ) : (
                  <NoChartActivity title="No announcements published in this period" />
                )}
              </ChartPanel>
              <ChartPanel title="Announcement engagement" period={period} busy={busy}>
                {data.receipts === null ? (
                  <NoChartActivity title="Receipt information unavailable in this scope" />
                ) : data.receipts.inAppSentCount > 0 ? (
                  <ColumnsChart
                    categories={['In-app sent', 'Read', 'Acknowledged']}
                    series={[
                      {
                        name: 'Receipts',
                        data: [
                          data.receipts.inAppSentCount,
                          data.receipts.readCount,
                          data.receipts.acknowledgedCount,
                        ],
                      },
                    ]}
                    colors={[theme.palette.primary.main]}
                  />
                ) : (
                  <NoChartActivity title="No in-app announcement receipts in this period" />
                )}
              </ChartPanel>
            </>
          );
        }}
      </SourceCharts>

      <SourceCharts
        source={schedules}
        title="Meetings and events"
        period={periodLabel}
        loadingTitles={['Meeting and event activity', 'Meeting and event status']}
      >
        {(data, busy) => (
          <>
            <ChartPanel title="Meeting and event activity" period={periodLabel} busy={busy}>
              {data.meetings + data.events > 0 ? (
                <DonutChart
                  items={[
                    { label: 'Meetings', value: data.meetings },
                    { label: 'Events', value: data.events },
                  ]}
                  colors={[theme.palette.primary.main, theme.palette.info.main]}
                  totalLabel="Occurrences"
                />
              ) : (
                <NoChartActivity title="No meeting or event occurrences in this period" />
              )}
            </ChartPanel>
            <ChartPanel title="Meeting and event status" period={periodLabel} busy={busy}>
              {data.states.some(({ value }) => value > 0) ? (
                <DonutChart
                  items={data.states}
                  colors={data.states.map(({ label }) => stateColor(theme, label))}
                  totalLabel="Occurrences"
                />
              ) : (
                <NoChartActivity title="No meeting or event occurrences in this period" />
              )}
            </ChartPanel>
          </>
        )}
      </SourceCharts>

      <SourceCharts
        source={appointments}
        title="Appointment decisions"
        period={`${periodLabel} · permitted school requests`}
      >
        {(data, busy) => (
          <ChartPanel
            title="Appointment decisions"
            period={`${periodLabel} · permitted school requests`}
            busy={busy}
          >
            {data.counts.some(({ value }) => value > 0) ? (
              <DonutChart
                items={data.counts}
                colors={data.counts.map(({ label }) => stateColor(theme, label))}
                totalLabel="Requests"
              />
            ) : (
              <NoChartActivity title="No appointment requests in this period" />
            )}
          </ChartPanel>
        )}
      </SourceCharts>

      <SourceCharts
        source={feedback}
        title="Suggestion feedback"
        period={`${periodLabel} · school suggestions`}
      >
        {(data, busy) => (
          <ChartPanel
            title="Suggestion feedback"
            period={`${periodLabel} · school suggestions`}
            busy={busy}
          >
            {data.withFeedback + data.awaitingFeedback > 0 ? (
              <DonutChart
                items={[
                  { label: 'Feedback sent', value: data.withFeedback },
                  { label: 'Awaiting feedback', value: data.awaitingFeedback },
                ]}
                colors={[theme.palette.success.main, theme.palette.warning.main]}
                totalLabel="Suggestions"
              />
            ) : (
              <NoChartActivity title="No suggestions submitted in this period" />
            )}
          </ChartPanel>
        )}
      </SourceCharts>

      <SourceCharts
        source={groups}
        title="Audience group membership"
        period="Selected academic year"
      >
        {(data, busy) => (
          <ChartPanel
            title="Audience group membership"
            period={`Selected academic year · ${data.items.length} of ${data.totalCount} groups`}
            busy={busy}
          >
            {data.items.length > 0 ? (
              <ColumnsChart
                categories={data.items.map(({ name }) => name)}
                series={[
                  { name: 'Students', data: data.items.map(({ studentCount }) => studentCount) },
                  { name: 'Employees', data: data.items.map(({ employeeCount }) => employeeCount) },
                ]}
                colors={[theme.palette.primary.main, theme.palette.info.main]}
                horizontal
                stacked
                showZero
              />
            ) : (
              <NoChartActivity
                title={
                  data.totalCount > 0
                    ? 'Group membership counts unavailable'
                    : 'No audience groups in this academic year'
                }
              />
            )}
          </ChartPanel>
        )}
      </SourceCharts>
    </Grid>
  );
}
