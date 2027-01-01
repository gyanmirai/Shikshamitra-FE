import type { ReactNode } from 'react';
import type { ScheduleCalendarItem } from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import Link from 'next/link';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fNumber, fPercent } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import { FormSectionCard } from 'src/components/form-section-card';
import { communicationPaths } from 'src/constants/comminication-menu';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';
import { DashboardWorkRow } from 'src/screens/mainDashboard/dashboard-work-row';
import { CommunicationDeliveryOutcome } from 'src/redux/communication/communicationTypes';
import {
  Box,
  Grid,
  List,
  Stack,
  Alert,
  Button,
  Divider,
  Skeleton,
  Typography,
} from '@mui/material';

import { scheduleStatusColors } from '../../meetings/schedulePresentation';
import { communicationSetupSettings } from '../../setup/communication-setup-catalog';
import {
  deliveryShare,
  deliveryHistoryHref,
  formatDeliveryPeriod,
} from '../delivery-performance-utils';

import type { DashboardSection } from './CommunicationAnalysis';
import type { CommunicationDashboardData } from '../use-communication-dashboard';

export function DashboardLink({
  href,
  children,
  ariaLabel,
}: {
  href?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return href ? (
    <Button
      component={Link}
      href={href}
      aria-label={ariaLabel}
      color="inherit"
      size="small"
      variant="text"
      endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
      sx={{ flexShrink: 0 }}
    >
      {children}
    </Button>
  ) : null;
}

export function DashboardSectionState<T>({
  query,
  children,
  height = 90,
  fillHeight = false,
}: {
  query: DashboardSection<T>;
  children: (data: T) => ReactNode;
  height?: number;
  fillHeight?: boolean;
}) {
  if (query.forbidden)
    return <Alert severity="warning">This information is outside your permitted scope.</Alert>;
  if (query.isError && query.data === undefined)
    return (
      <Alert
        severity="error"
        action={
          <Button size="small" color="inherit" onClick={query.retry}>
            Retry
          </Button>
        }
      >
        Could not load this section.
      </Alert>
    );
  if (query.data === undefined)
    return query.isFetching ? (
      <Skeleton variant="rounded" height={height} aria-label="Loading dashboard information" />
    ) : (
      <EmptyContent title="No information available in this scope" sx={{ py: 2 }} />
    );

  return (
    <Stack spacing={1} aria-busy={query.isFetching} sx={fillHeight ? { height: 1 } : undefined}>
      {query.isError && (
        <Alert
          severity="warning"
          action={
            <Button size="small" color="inherit" onClick={query.retry}>
              Retry
            </Button>
          }
        >
          Could not refresh. Showing the last successful result.
        </Alert>
      )}
      {children(query.data)}
    </Stack>
  );
}

function Metric<T>({
  title,
  titleInfo,
  icon,
  query,
  value,
  caption,
  href,
  priority,
}: {
  title: string;
  titleInfo: string;
  icon: string;
  query: DashboardSection<T>;
  value: (data: T) => number;
  caption: (data: T) => string;
  href?: string;
  priority?: boolean;
}) {
  const unavailable = query.forbidden || query.data === undefined;

  return (
    <Box sx={{ minWidth: 0 }}>
      {unavailable ? (
        <FormSectionCard
          title={title}
          descriptionTooltip={titleInfo}
          icon={icon}
          sx={{ height: 1 }}
        >
          <DashboardSectionState query={query} height={44}>
            {() => null}
          </DashboardSectionState>
        </FormSectionCard>
      ) : (
        <DashboardSectionState query={query} fillHeight>
          {(data) => (
            <DashboardCard
              title={title}
              titleInfo={titleInfo}
              value={fNumber(value(data))}
              description={caption(data)}
              icon={icon}
              density="overview"
              color="text.secondary"
              bgColor="background.neutral"
              href={href}
              valueTypographyProps={{
                sx: { color: priority && value(data) > 0 ? 'warning.main' : 'text.primary' },
              }}
            />
          )}
        </DashboardSectionState>
      )}
    </Box>
  );
}

export function WorklistRow({
  title,
  description,
  count,
  href,
  severity = 'default',
  action = 'View',
  icon = 'mdi:clipboard-list-outline',
}: {
  title: string;
  description?: string;
  count?: number;
  href?: string;
  severity?: 'default' | 'warning' | 'error' | 'success';
  action?: string;
  icon?: string;
}) {
  return (
    <List disablePadding>
      <DashboardWorkRow
        icon={icon}
        ariaLabel={`${action} ${title.toLowerCase()}`}
        widget={{
          id: title,
          title,
          subtitle: description,
          count,
          drilldownUrl: href,
          priority:
            count && severity === 'error'
              ? 'critical'
              : count && severity === 'warning'
                ? 'high'
                : undefined,
        }}
      />
    </List>
  );
}

const visibleAgenda = (items: ScheduleCalendarItem[]) =>
  items.filter((item) => item.state !== 'Draft' && item.state !== 'Cancelled');

export function scheduleHref(item: {
  id: string;
  date?: { key: string } | null;
  deliveryOccurrenceKey?: string | null;
}) {
  const params = new URLSearchParams({ scheduleId: item.id });
  const key = item.deliveryOccurrenceKey ?? item.date?.key;
  if (key) params.set('occurrence', key);
  return `${communicationPaths.schedules}?${params.toString()}`;
}

function Agenda({ dashboard }: { dashboard: CommunicationDashboardData }) {
  if (!dashboard.calendar) return null;
  return (
    <FormSectionCard
      title="Today's agenda"
      icon="mdi:calendar-clock-outline"
      description={dayjs(dashboard.today).format('D MMM YYYY')}
      descriptionTooltip="Today's first five visible meeting and event occurrences, excluding drafts and cancelled items. Times use the school's time zone."
      action={<DashboardLink href={communicationPaths.schedules}>Calendar</DashboardLink>}
      sx={{ height: 1 }}
    >
      <DashboardSectionState query={dashboard.calendar}>
        {(items) => {
          const rows = visibleAgenda(items);
          return rows.length === 0 ? (
            <EmptyContent title="No meetings or events today" sx={{ py: 4 }} />
          ) : (
            <Stack spacing={0.5} divider={<Divider />}>
              {rows.slice(0, 5).map((item) => (
                <Stack
                  key={`${item.id}:${item.date.key}`}
                  direction="row"
                  alignItems="center"
                  gap={1}
                  sx={{ py: 0.75 }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={600}
                    sx={{ width: 64, flexShrink: 0 }}
                  >
                    {item.allDay
                      ? 'All day'
                      : dayjs(item.date.start).tz(dashboard.zone).format('h:mm A')}
                  </Typography>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.kind}
                      {item.location ? ` · ${item.location}` : ''}
                    </Typography>
                  </Box>
                  <Label color={scheduleStatusColors[item.state]}>{item.state}</Label>
                  <DashboardLink href={scheduleHref(item)} ariaLabel={`View ${item.title}`}>
                    View
                  </DashboardLink>
                </Stack>
              ))}
              {rows.length > 5 && (
                <Typography variant="caption" color="text.secondary">
                  Showing 5 of {fNumber(rows.length)} occurrences.
                </Typography>
              )}
            </Stack>
          );
        }}
      </DashboardSectionState>
    </FormSectionCard>
  );
}

function RecentAnnouncements({ dashboard }: { dashboard: CommunicationDashboardData }) {
  if (!dashboard.announcements) return null;
  return (
    <FormSectionCard
      title="Recent announcements"
      icon="mdi:bullhorn-outline"
      description={dashboard.periodLabel}
      descriptionTooltip="The five most recently published announcements you can view within the selected activity period."
      sx={{ height: 1 }}
      action={<DashboardLink href={communicationPaths.announcements}>View all</DashboardLink>}
    >
      <DashboardSectionState query={dashboard.announcements}>
        {(data) =>
          data.recent.length ? (
            <Stack spacing={0.5} divider={<Divider />}>
              {data.recent.map((item) => (
                <Stack
                  key={item.id}
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  gap={1}
                  sx={{ py: 0.75 }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.publishedAt
                        ? dayjs(item.publishedAt).tz(data.timeZone).format('D MMM YYYY, h:mm A')
                        : 'Publication time unavailable'}
                    </Typography>
                  </Box>
                  <Label color={item.status === 'Completed' ? 'info' : 'success'}>
                    {item.status}
                  </Label>
                </Stack>
              ))}
            </Stack>
          ) : (
            <EmptyContent title="No recent announcements" sx={{ py: 4 }} />
          )
        }
      </DashboardSectionState>
    </FormSectionCard>
  );
}

function DeliveryReliability({ dashboard }: { dashboard: CommunicationDashboardData }) {
  if (!dashboard.delivery) return null;
  return (
    <FormSectionCard
      title="Delivery reliability"
      icon="mdi:message-check-outline"
      descriptionTooltip="Recorded delivery attempts in the selected activity period, grouped by confirmed, exception and unconfirmed outcomes."
      sx={{ height: 1 }}
    >
      <DashboardSectionState query={dashboard.delivery}>
        {(data) => {
          const confirmed = deliveryShare(data.totals.confirmed, data.totals.attempts);
          return (
            <Stack spacing={1}>
              <Typography variant="caption" color="text.secondary">
                {formatDeliveryPeriod(data)} · {data.timeZone}
              </Typography>
              <Grid container spacing={1}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <DashboardCard
                    title="Confirmed delivered"
                    titleInfo="Percentage of recorded delivery attempts with confirmed outcomes in the selected period. No percentage is available when there are no attempts."
                    icon="mdi:message-check-outline"
                    value={
                      confirmed === null ? '—' : fPercent(confirmed, { minimumFractionDigits: 1 })
                    }
                    density="overview"
                    color="text.secondary"
                    bgColor="background.neutral"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <DashboardCard
                    title="Delivery attempts"
                    titleInfo="Total recorded communication delivery attempts across all channels in the selected activity period."
                    icon="mdi:send-outline"
                    value={fNumber(data.totals.attempts)}
                    density="overview"
                    color="text.secondary"
                    bgColor="background.neutral"
                  />
                </Grid>
              </Grid>
              <Stack
                direction="row"
                sx={{
                  height: 10,
                  borderRadius: 1,
                  bgcolor: 'background.neutral',
                  overflow: 'hidden',
                }}
                aria-hidden
              >
                {[
                  { count: data.totals.confirmed, color: 'success.main' },
                  { count: data.totals.exceptions, color: 'error.main' },
                  { count: data.totals.unconfirmed, color: 'text.secondary' },
                ].map((segment) => (
                  <Box
                    key={segment.color}
                    sx={{
                      width: `${deliveryShare(segment.count, data.totals.attempts) ?? 0}%`,
                      bgcolor: segment.color,
                    }}
                  />
                ))}
              </Stack>
              <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="space-between">
                <Typography variant="caption" color="success.main">
                  Confirmed {fNumber(data.totals.confirmed)}
                </Typography>
                <Typography
                  variant="caption"
                  color={data.totals.exceptions ? 'error.main' : 'text.secondary'}
                >
                  Exceptions {fNumber(data.totals.exceptions)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Other / unconfirmed {fNumber(data.totals.unconfirmed)}
                </Typography>
              </Stack>
              {data.totals.attempts === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No delivery attempts in this period.
                </Typography>
              )}
              <DashboardLink
                href={dashboard.canViewHistory ? deliveryHistoryHref(data) : undefined}
              >
                View history
              </DashboardLink>
            </Stack>
          );
        }}
      </DashboardSectionState>
    </FormSectionCard>
  );
}

export function SetupReadiness({ dashboard }: { dashboard: CommunicationDashboardData }) {
  if (!dashboard.setup) return null;
  return (
    <FormSectionCard
      title="Communication setup"
      icon="mdi:cog-outline"
      descriptionTooltip="Review the communication settings available for your school."
      action={<DashboardLink href={communicationPaths.setup}>Setup guide</DashboardLink>}
      sx={{ height: 1 }}
    >
      <DashboardSectionState query={dashboard.setup}>
        {(data) =>
          data.checks.length ? (
            <Stack spacing={0.5} divider={<Divider />}>
              {data.reviewedAt && (
                <Typography variant="caption" color="text.secondary">
                  Setup review saved{' '}
                  {dayjs(data.reviewedAt).tz(dashboard.zone).format('D MMM YYYY')}
                </Typography>
              )}
              {data.checks.map((check) => {
                const setting = communicationSetupSettings.find((item) => item.key === check.key);
                return setting ? (
                  <Stack
                    key={check.key}
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={1}
                    sx={{ py: 0.75 }}
                  >
                    <Typography variant="body2">{setting.title}</Typography>
                    <Stack direction="row" alignItems="center" gap={1}>
                      <Label color={check.configured ? 'success' : 'warning'}>
                        {check.configured
                          ? 'Configured'
                          : data.deferredKeys.includes(check.key)
                            ? 'Deferred · needs setup'
                            : 'Needs setup'}
                      </Label>
                      {!check.configured && (
                        <DashboardLink href={setting.path} ariaLabel={`Open ${setting.title}`}>
                          Open
                        </DashboardLink>
                      )}
                    </Stack>
                  </Stack>
                ) : null;
              })}
            </Stack>
          ) : (
            <EmptyContent title="No setup checks available" sx={{ py: 2 }} />
          )
        }
      </DashboardSectionState>
    </FormSectionCard>
  );
}

function NeedsAttention({
  dashboard,
  checklistHref,
}: {
  dashboard: CommunicationDashboardData;
  checklistHref: string;
}) {
  const queues = [
    dashboard.delivery && {
      query: dashboard.delivery,
      count: dashboard.delivery.data?.totals.exceptions,
    },
    dashboard.appointments && {
      query: dashboard.appointments,
      count: dashboard.appointments.data?.totalCount,
    },
    dashboard.awaitingFeedback && {
      query: dashboard.awaitingFeedback,
      count: dashboard.awaitingFeedback.data?.totalCount,
    },
    dashboard.announcements && {
      query: dashboard.announcements,
      count: dashboard.announcements.data?.draftCount,
    },
  ].filter((queue) => queue !== undefined);
  const complete =
    queues.length > 0 &&
    queues.every(({ query, count }) => !query.forbidden && !query.isError && count !== undefined);
  const openCount = queues.reduce((total, queue) => total + (queue.count ?? 0), 0);

  return (
    <FormSectionCard
      title="Needs attention"
      icon="mdi:clipboard-alert-outline"
      descriptionTooltip="Review delivery exceptions, appointment requests, suggestions and announcement drafts in their source worklists."
      action={
        <Button
          size="small"
          color="inherit"
          endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
          component={Link}
          href={checklistHref}
        >
          View checklist
        </Button>
      }
      sx={{ height: 1 }}
    >
      {complete && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          sx={{ bgcolor: 'background.neutral', p: 1.5, borderRadius: 1 }}
        >
          <Typography variant="h6">
            {fNumber(queues.filter(({ count }) => (count ?? 0) > 0).length)} work areas
          </Typography>
          <Label color={openCount ? 'warning' : 'default'}>
            {fNumber(openCount)} items to review
          </Label>
        </Stack>
      )}
      {queues.length === 0 && (
        <EmptyContent title="No task queues available in your scope" sx={{ py: 4 }} />
      )}
      <Stack spacing={0.5} divider={<Divider />}>
        {dashboard.delivery && (
          <DashboardSectionState query={dashboard.delivery} height={44}>
            {(data) => (
              <WorklistRow
                title="Delivery exceptions"
                icon="mdi:message-alert-outline"
                description={formatDeliveryPeriod(data)}
                count={data.totals.exceptions}
                severity="error"
                href={
                  dashboard.canViewHistory
                    ? deliveryHistoryHref(data, CommunicationDeliveryOutcome.Exception)
                    : undefined
                }
              />
            )}
          </DashboardSectionState>
        )}
        {dashboard.appointments && (
          <DashboardSectionState query={dashboard.appointments} height={44}>
            {(data) => (
              <WorklistRow
                title="Pending appointments"
                icon="mdi:calendar-account-outline"
                description="Permitted requests · all dates"
                count={data.totalCount}
                severity="warning"
                href={communicationPaths.appointments}
              />
            )}
          </DashboardSectionState>
        )}
        {dashboard.awaitingFeedback && (
          <DashboardSectionState query={dashboard.awaitingFeedback} height={44}>
            {(data) => (
              <WorklistRow
                title="Suggestions awaiting feedback"
                icon="mdi:message-reply-text-outline"
                description="School suggestion queue · all dates"
                count={data.totalCount}
                severity="warning"
                href={`${communicationPaths.feedback}?hasFeedback=false`}
              />
            )}
          </DashboardSectionState>
        )}
        {dashboard.announcements && (
          <DashboardSectionState query={dashboard.announcements} height={44}>
            {(data) => (
              <WorklistRow
                title="Announcement drafts"
                icon="mdi:bullhorn-outline"
                description="Selected academic year"
                count={data.draftCount}
                href={`${communicationPaths.announcements}?status=Draft`}
              />
            )}
          </DashboardSectionState>
        )}
      </Stack>
    </FormSectionCard>
  );
}

function QuickActions({ dashboard }: { dashboard: CommunicationDashboardData }) {
  const actions = [
    {
      permitted: dashboard.canViewAnnouncements,
      label: 'Announcements',
      icon: 'mdi:bullhorn-outline',
      href: communicationPaths.announcements,
    },
    {
      permitted: dashboard.canViewSchedules,
      label: 'Meetings & events',
      icon: 'mdi:calendar-clock-outline',
      href: communicationPaths.schedules,
    },
    {
      permitted: dashboard.canViewAppointments,
      label: 'Appointments',
      icon: 'mdi:calendar-account-outline',
      href: communicationPaths.appointments,
    },
    {
      permitted: dashboard.canViewFeedback,
      label: 'Feedback',
      icon: 'mdi:message-reply-text-outline',
      href: communicationPaths.feedback,
    },
    {
      permitted: dashboard.canViewReports,
      label: 'Communication reports',
      icon: 'mdi:file-chart-outline',
      href: communicationPaths.reports,
    },
  ].filter(({ permitted }) => permitted);

  return (
    <FormSectionCard
      title="Quick Actions"
      icon="mdi:flash-outline"
      descriptionTooltip="Open an authorized communication submodule."
      sx={{ height: 1 }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 105px), 1fr))',
          gap: 1,
        }}
      >
        {actions.map(({ label, icon, href }) => (
          <Button
            key={href}
            component={Link}
            href={href}
            prefetch={false}
            variant="outlined"
            color="inherit"
            sx={{ flexDirection: 'column', gap: 1, minHeight: 86, textAlign: 'center' }}
          >
            <Iconify icon={icon} width={24} aria-hidden />
            {label}
          </Button>
        ))}
        {dashboard.groups && (
          <DashboardSectionState query={dashboard.groups} height={86} fillHeight>
            {(data) => (
              <Button
                component={Link}
                href={communicationPaths.groupManagement}
                prefetch={false}
                variant="outlined"
                color="inherit"
                sx={{
                  flexDirection: 'column',
                  gap: 1,
                  minHeight: 86,
                  textAlign: 'center',
                  height: 1,
                }}
              >
                <Iconify icon="mdi:account-group-outline" width={24} aria-hidden />
                Audience groups
                <Typography variant="caption" color="text.secondary">
                  {fNumber(data.totalCount)} saved groups
                </Typography>
              </Button>
            )}
          </DashboardSectionState>
        )}
      </Box>
    </FormSectionCard>
  );
}

export function CommunicationOverview({
  dashboard,
  checklistHref,
}: {
  dashboard: CommunicationDashboardData;
  checklistHref: string;
}) {
  const hasQuickActions =
    dashboard.canViewAnnouncements ||
    dashboard.canViewSchedules ||
    dashboard.canViewAppointments ||
    dashboard.canViewFeedback ||
    dashboard.canViewReports ||
    Boolean(dashboard.groups);

  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 216px), 1fr))',
          overflowWrap: 'anywhere',
        }}
      >
        {dashboard.announcements && (
          <Metric
            title="Published today"
            titleInfo="Announcements published today in the school's time zone. The caption shows announcements scheduled for later today."
            icon="mdi:bullhorn-outline"
            query={dashboard.announcements}
            value={(data) => data.publishedToday}
            caption={(data) => `${fNumber(data.scheduledToday)} scheduled today`}
            href={communicationPaths.announcements}
          />
        )}
        {dashboard.calendar && (
          <Metric
            title="Today's meetings & events"
            titleInfo="Visible meeting and event occurrences for the current school day, excluding drafts and cancelled occurrences."
            icon="mdi:calendar-clock-outline"
            query={dashboard.calendar}
            value={(data) => visibleAgenda(data).length}
            caption={(data) => {
              const agenda = visibleAgenda(data);
              const meetings = agenda.filter((item) => item.kind === 'Meeting').length;
              const events = agenda.filter((item) => item.kind === 'Event').length;
              return `${fNumber(meetings)} ${meetings === 1 ? 'meeting' : 'meetings'} · ${fNumber(events)} ${events === 1 ? 'event' : 'events'}`;
            }}
            href={communicationPaths.schedules}
          />
        )}
        {dashboard.appointments && (
          <Metric
            title="Pending appointments"
            titleInfo="All permitted appointment requests still pending, across all requested dates."
            icon="mdi:calendar-account-outline"
            query={dashboard.appointments}
            value={(data) => data.totalCount}
            caption={() => 'Permitted requests · all dates'}
            href={communicationPaths.appointments}
            priority
          />
        )}
        {dashboard.awaitingFeedback && (
          <Metric
            title="Awaiting feedback"
            titleInfo="School suggestions in the permitted worklist that have no feedback yet, across all submission dates."
            icon="mdi:message-reply-text-outline"
            query={dashboard.awaitingFeedback}
            value={(data) => data.totalCount}
            caption={() => 'School suggestion queue · all dates'}
            href={`${communicationPaths.feedback}?hasFeedback=false`}
            priority
          />
        )}
      </Box>
      <Grid container spacing={1.5} alignItems="stretch">
        {hasQuickActions && (
          <Grid size={{ xs: 12, md: 6 }}>
            <QuickActions dashboard={dashboard} />
          </Grid>
        )}
        <Grid size={{ xs: 12, md: hasQuickActions ? 6 : 12 }}>
          <NeedsAttention dashboard={dashboard} checklistHref={checklistHref} />
        </Grid>
        {dashboard.calendar && (
          <Grid size={{ xs: 12, md: dashboard.announcements ? 6 : 12 }}>
            <Agenda dashboard={dashboard} />
          </Grid>
        )}
        {dashboard.announcements && (
          <Grid size={{ xs: 12, md: dashboard.calendar ? 6 : 12 }}>
            <RecentAnnouncements dashboard={dashboard} />
          </Grid>
        )}
        {dashboard.delivery && (
          <Grid size={{ xs: 12, md: dashboard.setup ? 6 : 12 }}>
            <DeliveryReliability dashboard={dashboard} />
          </Grid>
        )}
        {dashboard.setup && (
          <Grid size={{ xs: 12, md: dashboard.delivery ? 6 : 12 }}>
            <SetupReadiness dashboard={dashboard} />
          </Grid>
        )}
      </Grid>
    </Stack>
  );
}
