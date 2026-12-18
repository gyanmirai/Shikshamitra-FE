'use client';

import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  CommunicationChannelDelivery,
  CommunicationDeliveryPerformance,
} from 'src/redux/communication/communicationTypes';

import dayjs from 'dayjs';
import Link from 'next/link';
import { stylesMode } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { useTheme, useColorScheme } from '@mui/material/styles';
import { Chart, useChart } from 'src/components/chart';
import { fNumber, fPercent } from 'src/utils/format-number';
import CustomAccordion from 'src/components/custom-accordian';
import CustomizableTable from 'src/components/customizabaleTable';
import { communicationPaths } from 'src/constants/comminication-menu';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { CommunicationDeliveryOutcome } from 'src/redux/communication/communicationTypes';
import {
  Box,
  Card,
  Grid,
  Stack,
  Table,
  Button,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  CardHeader,
  Typography,
  CardActionArea,
  LinearProgress,
  TableContainer,
} from '@mui/material';

import {
  deliveryShare,
  deliveryHistoryHref,
  formatDeliveryPeriod,
} from '../delivery-performance-utils';

type Props = {
  performance: CommunicationDeliveryPerformance;
  canViewHistory: boolean;
  canViewReports: boolean;
};

const formatShare = (count: number, total: number) => {
  const share = deliveryShare(count, total);
  return share === null ? 'N/A' : fPercent(share, { minimumFractionDigits: 1 });
};

const actionText = { color: 'primary.dark', [stylesMode.dark]: { color: 'primary.light' } };
const successText = { color: 'success.darker', [stylesMode.dark]: { color: 'success.light' } };
const exceptionText = { color: 'error.dark', [stylesMode.dark]: { color: 'error.light' } };
const confirmedFill = { bgcolor: 'success.dark', [stylesMode.dark]: { bgcolor: 'success.light' } };
const exceptionFill = { bgcolor: 'error.dark', [stylesMode.dark]: { bgcolor: 'error.light' } };
const unconfirmedFill = { bgcolor: 'text.secondary' };

function SectionLink({ href, children }: { href?: string; children: ReactNode }) {
  if (!href) return null;

  return (
    <Button
      component={Link}
      href={href}
      size="small"
      color="inherit"
      sx={{ flexShrink: 0, ...actionText }}
    >
      {children}
    </Button>
  );
}

function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <CardHeader
      title={title}
      subheader={subtitle}
      action={action}
      slotProps={{
        title: { variant: 'subtitle1', component: 'h2' },
        subheader: { variant: 'caption' },
      }}
      sx={{
        px: 2,
        pt: 1.5,
        pb: 0.5,
        alignItems: 'flex-start',
        '& .MuiCardHeader-content': { minWidth: 0 },
        '& .MuiCardHeader-action': { m: 0 },
      }}
    />
  );
}

function MetricCard({
  title,
  count,
  caption,
  href,
  exception,
}: {
  title: string;
  count: number;
  caption: string;
  href?: string;
  exception?: boolean;
}) {
  const content = (
    <Stack
      spacing={0.5}
      sx={{ p: 1.5, height: 1, minHeight: 104, justifyContent: 'space-between' }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={0.5}
        sx={{ minHeight: { xs: 40, lg: 'auto' } }}
      >
        <Typography
          variant="subtitle2"
          component="h2"
          color="text.secondary"
          sx={{ overflowWrap: 'anywhere' }}
        >
          {title}
        </Typography>
        {href && (
          <Iconify
            icon="mdi:chevron-right"
            width={18}
            sx={{ flexShrink: 0, ...actionText }}
            aria-hidden
          />
        )}
      </Stack>
      <Typography
        variant="h4"
        component="p"
        sx={{
          fontVariantNumeric: 'tabular-nums',
          ...(exception && count > 0 ? exceptionText : { color: 'text.primary' }),
          overflowWrap: 'anywhere',
        }}
      >
        {fNumber(count)}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {caption}
      </Typography>
    </Stack>
  );

  return (
    <Card
      variant="outlined"
      sx={{
        height: 1,
        boxShadow: 'none',
        borderColor: exception && count > 0 ? 'error.main' : 'divider',
      }}
    >
      {href ? (
        <CardActionArea
          component={Link}
          href={href}
          aria-label={`View ${title.toLowerCase()}, ${fNumber(count)}, ${caption}`}
          sx={{ height: 1, '&.Mui-focusVisible': { outlineOffset: -3 } }}
        >
          {content}
        </CardActionArea>
      ) : (
        content
      )}
    </Card>
  );
}

function OutcomeSummary({
  performance,
  canViewHistory,
}: Pick<Props, 'performance' | 'canViewHistory'>) {
  const { totals } = performance;
  const segments = [
    { title: 'Confirmed delivered', count: totals.confirmed, fill: confirmedFill },
    { title: 'Delivery exceptions', count: totals.exceptions, fill: exceptionFill },
    { title: 'Other / unconfirmed', count: totals.unconfirmed, fill: unconfirmedFill },
  ];

  return (
    <Card variant="outlined">
      <SectionHeader
        title="Delivery Outcomes"
        subtitle={`${fNumber(totals.attempts)} delivery attempts`}
        action={
          <SectionLink href={canViewHistory ? deliveryHistoryHref(performance) : undefined}>
            View history
          </SectionLink>
        }
      />
      <Stack spacing={1} sx={{ p: 2, pt: 0.5 }}>
        <Grid container spacing={{ xs: 1, md: 2 }} alignItems="center">
          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <Typography variant="subtitle2" color="text.secondary">
              Confirmed delivered
            </Typography>
            <Typography
              variant="h3"
              component="p"
              sx={{
                fontVariantNumeric: 'tabular-nums',
                my: 0.25,
                ...(totals.attempts ? successText : { color: 'text.secondary' }),
              }}
            >
              {formatShare(totals.confirmed, totals.attempts)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {totals.attempts > 0
                ? `${fNumber(totals.confirmed)} of ${fNumber(totals.attempts)} attempts have a confirmed delivery outcome.`
                : 'No delivery attempts in this period.'}
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 8, md: 9 }}>
            <Box
              aria-hidden
              sx={{
                display: 'flex',
                height: 20,
                bgcolor: 'action.hover',
                borderRadius: 0.75,
                overflow: 'hidden',
                mb: 1,
              }}
            >
              {segments.map(
                ({ title, count, fill }) =>
                  count > 0 && (
                    <Box
                      key={title}
                      sx={{
                        width: `${deliveryShare(count, totals.attempts) ?? 0}%`,
                        ...fill,
                      }}
                    />
                  )
              )}
            </Box>
            <Grid container spacing={1.5}>
              {segments.map(({ title, count, fill }) => (
                <Grid key={title} size={{ xs: 4 }}>
                  <Typography
                    variant="subtitle1"
                    component="p"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {fNumber(count)}
                  </Typography>
                  <Stack direction="row" spacing={0.5} alignItems="flex-start">
                    <Box
                      aria-hidden
                      sx={{
                        width: 9,
                        height: 9,
                        borderRadius: 0.25,
                        mt: 0.5,
                        ...fill,
                        flexShrink: 0,
                      }}
                    />
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
                    >
                      {title}
                    </Typography>
                  </Stack>
                </Grid>
              ))}
            </Grid>
          </Grid>
        </Grid>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}
        >
          Confirmed includes delivered, read, replied and acknowledged. Exceptions include failed,
          bounced and skipped. Other attempts may be queued, sent or awaiting confirmation.
        </Typography>
      </Stack>
    </Card>
  );
}

function DailyValues({ daily }: { daily: CommunicationDeliveryPerformance['daily'] }) {
  return (
    <CustomAccordion
      title="Daily Delivery Values"
      content={
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="Daily delivery activity values" sx={{ minWidth: 390 }}>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell align="right">Attempts</TableCell>
                <TableCell align="right">Confirmed</TableCell>
                <TableCell align="right">Exceptions</TableCell>
                <TableCell align="right">Other / unconfirmed</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {daily.map((day) => (
                <TableRow key={day.date}>
                  <TableCell component="th" scope="row">
                    {dayjs(day.date).format('D MMM')}
                  </TableCell>
                  <TableCell align="right">{fNumber(day.attempts)}</TableCell>
                  <TableCell align="right">{fNumber(day.confirmed)}</TableCell>
                  <TableCell align="right">{fNumber(day.exceptions)}</TableCell>
                  <TableCell align="right">{fNumber(day.unconfirmed)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      }
    />
  );
}

function DeliveryActivity({ performance }: Pick<Props, 'performance'>) {
  const theme = useTheme();
  const { mode, systemMode } = useColorScheme();
  const dark = mode === 'dark' || (mode === 'system' && systemMode === 'dark');
  const { daily, totals } = performance;
  const options = useChart({
    chart: { animations: { enabled: false } },
    colors: [theme.palette.grey[dark ? 400 : 600], theme.palette.success[dark ? 'light' : 'dark']],
    xaxis: { categories: daily.map((day) => dayjs(day.date).format('D MMM')) },
    yaxis: {
      min: 0,
      title: { text: 'Attempts' },
      labels: { formatter: (value: number) => fNumber(value) },
    },
    plotOptions: { bar: { columnWidth: '58%', borderRadius: 3 } },
    dataLabels: { enabled: false },
    tooltip: { y: { formatter: (value: number) => fNumber(value) } },
    legend: { show: true, position: 'top', horizontalAlign: 'left' },
  });

  return (
    <Card variant="outlined" sx={{ height: 1 }}>
      <SectionHeader title="Delivery Activity" subtitle="By attempt creation date" />
      <Stack spacing={0.75} sx={{ p: 2, pt: 0.5 }}>
        <Stack direction="row" alignItems="baseline" spacing={1}>
          <Typography variant="h5" component="p" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {fNumber(totals.attempts)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            attempts in this period
          </Typography>
        </Stack>
        {totals.attempts > 0 ? (
          <Chart
            type="bar"
            series={[
              { name: 'Attempts', data: daily.map((day) => day.attempts) },
              { name: 'Confirmed delivered', data: daily.map((day) => day.confirmed) },
            ]}
            options={options}
            height={230}
          />
        ) : (
          <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 230 }} spacing={0.5}>
            <Typography variant="body2" color="text.secondary">
              No delivery activity in this period
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Delivery attempts will appear here as they are recorded.
            </Typography>
          </Stack>
        )}
        <Typography
          variant="caption"
          sx={totals.exceptions > 0 ? exceptionText : { color: 'text.secondary' }}
        >
          {fNumber(totals.exceptions)} delivery exceptions in this period.
        </Typography>
        <DailyValues daily={daily} />
      </Stack>
    </Card>
  );
}

function ChannelUsage({
  performance,
  channels,
}: {
  performance: CommunicationDeliveryPerformance;
  channels: CommunicationChannelDelivery[];
}) {
  return (
    <Card variant="outlined" sx={{ height: 1 }}>
      <SectionHeader title="Channel Usage" subtitle="Share of all delivery attempts" />
      <Stack spacing={1.5} sx={{ p: 2, pt: 1 }}>
        {channels.map((channel) => {
          const share = deliveryShare(channel.attempts, performance.totals.attempts);
          const formattedShare = formatShare(channel.attempts, performance.totals.attempts);
          return (
            <Box
              key={channel.channel}
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(75px, 1fr) minmax(40px, 1.5fr) max-content',
                  sm: 'minmax(90px, 1fr) minmax(40px, 2fr) max-content',
                },
                alignItems: 'center',
                gap: 1,
              }}
            >
              <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                {channelLabel(channel.channel)}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={share ?? 0}
                aria-label={`${channelLabel(channel.channel)} share of delivery attempts`}
                aria-valuetext={`${formattedShare}, ${fNumber(channel.attempts)} attempts`}
                sx={{
                  height: 8,
                  borderRadius: 0.75,
                  bgcolor: 'background.neutral',
                  '& .MuiLinearProgress-bar': {
                    bgcolor: 'primary.dark',
                    [stylesMode.dark]: { bgcolor: 'primary.light' },
                    transition: 'none',
                  },
                }}
              />
              <Stack alignItems="flex-end" spacing={0}>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {fNumber(channel.attempts)}
                </Typography>
                {share !== null && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formattedShare}
                  </Typography>
                )}
              </Stack>
            </Box>
          );
        })}
        <Stack
          direction="row"
          justifyContent="space-between"
          sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}
        >
          <Typography variant="body2" color="text.secondary">
            Total attempts
          </Typography>
          <Typography variant="subtitle2">{fNumber(performance.totals.attempts)}</Typography>
        </Stack>
      </Stack>
    </Card>
  );
}

function ChannelPerformance({
  performance,
  channels,
  canViewHistory,
  reportHref,
}: {
  performance: CommunicationDeliveryPerformance;
  channels: CommunicationChannelDelivery[];
  canViewHistory: boolean;
  reportHref?: string;
}) {
  const data = channels.map((row) => ({
    ...row,
    id: row.channel,
    channelName: channelLabel(row.channel),
    confirmedShare: deliveryShare(row.confirmed, row.attempts),
  }));

  const columns: IColumn[] = [
    {
      id: 'channelName',
      label: 'Channel',
      rowHeader: true,
      isFilter: false,
      minWidth: 110,
      sticky: true,
      stickyPosition: 'left',
      render: (value, row) =>
        canViewHistory ? (
          <Button
            component={Link}
            href={deliveryHistoryHref(performance, undefined, row.channel)}
            size="small"
            color="inherit"
            sx={{ px: 0, justifyContent: 'flex-start', ...actionText }}
          >
            {value}
          </Button>
        ) : (
          <Typography variant="body2" fontWeight={600}>
            {value}
          </Typography>
        ),
    },
    ...[
      { id: 'attempts', label: 'Attempts' },
      { id: 'confirmed', label: 'Confirmed' },
      { id: 'exceptions', label: 'Exceptions' },
      { id: 'unconfirmed', label: 'Other / unconfirmed' },
    ].map(({ id, label }): IColumn => ({
      id,
      label,
      align: 'right',
      minWidth: 96,
      isFilter: false,
      valueType: 'number',
      render: (value) => (
        <Typography
          variant="body2"
          sx={{
            fontVariantNumeric: 'tabular-nums',
            ...(id === 'exceptions' && value > 0 ? exceptionText : { color: 'text.primary' }),
          }}
        >
          {fNumber(value)}
        </Typography>
      ),
    })),
    {
      id: 'confirmedShare',
      label: 'Confirmed share',
      minWidth: 160,
      align: 'right',
      isFilter: false,
      render: (value: unknown) =>
        typeof value !== 'number' || !Number.isFinite(value) ? (
          <Typography variant="body2" color="text.secondary">
            N/A
          </Typography>
        ) : (
          <Stack direction="row" justifyContent="flex-end" alignItems="center" spacing={1}>
            <LinearProgress
              variant="determinate"
              color="success"
              value={value}
              aria-label="Confirmed delivery share"
              aria-valuetext={fPercent(value, { minimumFractionDigits: 1 })}
              sx={{
                width: 72,
                height: 6,
                borderRadius: 0.75,
                bgcolor: 'background.neutral',
                '& .MuiLinearProgress-bar': { ...confirmedFill, transition: 'none' },
              }}
            />
            <Typography
              variant="body2"
              fontWeight={600}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fPercent(value, { minimumFractionDigits: 1 })}
            </Typography>
          </Stack>
        ),
    },
  ];

  return (
    <CustomizableTable
      tableId="communication-channel-performance"
      tableTitle="Channel Performance"
      variant="compact"
      headerContent={
        <SectionHeader
          title="Channel Performance"
          subtitle="Delivery outcomes by channel"
          action={<SectionLink href={reportHref}>View reports</SectionLink>}
        />
      }
      columns={columns}
      data={data}
      getRowKey={(row) => row.id}
      showToolbar={false}
      isPagination={false}
      isSearch={false}
      isFilter={false}
      showColumns={false}
      showExport={false}
      showFullScreen={false}
      isShowedDense={false}
      noDataText="No channels available"
    />
  );
}

export function DeliveryPerformanceContent({ performance, canViewHistory, canViewReports }: Props) {
  const { totals } = performance;
  const historyHref = canViewHistory ? deliveryHistoryHref(performance) : undefined;
  const reportsHref = canViewReports ? communicationPaths.reports : undefined;
  const channels = [...performance.channels].sort(
    (a, b) => b.attempts - a.attempts || a.channel - b.channel
  );
  const metricHref = (outcome: CommunicationDeliveryOutcome) =>
    canViewHistory ? deliveryHistoryHref(performance, outcome) : undefined;
  const percentOfAttempts = (value: number) =>
    totals.attempts > 0
      ? `${formatShare(value, totals.attempts)} of attempts`
      : 'No attempts in this period';

  return (
    <Stack spacing={1}>
      <Grid container spacing={1}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <MetricCard
            title="Attempts in Last 7 Days"
            count={totals.attempts}
            caption={formatDeliveryPeriod(performance)}
            href={historyHref}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <MetricCard
            title="Confirmed Delivered"
            count={totals.confirmed}
            caption={percentOfAttempts(totals.confirmed)}
            href={metricHref(CommunicationDeliveryOutcome.Confirmed)}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <MetricCard
            title="Delivery Exceptions"
            count={totals.exceptions}
            caption={percentOfAttempts(totals.exceptions)}
            href={metricHref(CommunicationDeliveryOutcome.Exception)}
            exception
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <MetricCard
            title="Other / Unconfirmed"
            count={totals.unconfirmed}
            caption={percentOfAttempts(totals.unconfirmed)}
            href={metricHref(CommunicationDeliveryOutcome.Unconfirmed)}
          />
        </Grid>
      </Grid>
      <OutcomeSummary performance={performance} canViewHistory={canViewHistory} />
      <Grid container spacing={1}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <DeliveryActivity performance={performance} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <ChannelUsage performance={performance} channels={channels} />
        </Grid>
      </Grid>
      <ChannelPerformance
        performance={performance}
        channels={channels}
        canViewHistory={canViewHistory}
        reportHref={reportsHref}
      />
    </Stack>
  );
}
