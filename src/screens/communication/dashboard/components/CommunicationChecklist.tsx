import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { Grid, Stack, Divider, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { communicationPaths } from 'src/constants/comminication-menu';
import { CommunicationDeliveryOutcome } from 'src/redux/communication/communicationTypes';

import { deliveryHistoryHref, formatDeliveryPeriod } from '../delivery-performance-utils';
import {
  WorklistRow,
  scheduleHref,
  DashboardLink,
  SetupReadiness,
  DashboardSectionState,
} from './CommunicationOverview';

import type { CommunicationDashboardData } from '../use-communication-dashboard';

export function CommunicationChecklist({ dashboard }: { dashboard: CommunicationDashboardData }) {
  const counts = [
    dashboard.delivery && {
      query: dashboard.delivery,
      count: dashboard.delivery.data?.totals.exceptions,
    },
    dashboard.pastAppointments && {
      query: dashboard.pastAppointments,
      count: dashboard.pastAppointments.data?.totalCount,
    },
    dashboard.todayAppointments && {
      query: dashboard.todayAppointments,
      count: dashboard.todayAppointments.data?.totalCount,
    },
    dashboard.futureAppointments && {
      query: dashboard.futureAppointments,
      count: dashboard.futureAppointments.data?.totalCount,
    },
    dashboard.awaitingFeedback && {
      query: dashboard.awaitingFeedback,
      count: dashboard.awaitingFeedback.data?.totalCount,
    },
    dashboard.announcements && {
      query: dashboard.announcements,
      count:
        dashboard.announcements.data &&
        dashboard.announcements.data.scheduledToday + dashboard.announcements.data.draftCount,
    },
  ].filter((entry) => entry !== undefined);
  const countsAvailable =
    counts.length > 0 &&
    counts.every(({ query, count }) => !query.forbidden && !query.isError && count !== undefined);
  const openCount = counts.reduce((total, entry) => total + (entry.count ?? 0), 0);

  return (
    <Stack spacing={1.5}>
      <FormSectionCard
        title="Operational checklist"
        icon="mdi:clipboard-list-outline"
        description="Pending work in your permitted communication worklists."
        descriptionTooltip="Open a row to review its source workflow. Delivery exceptions and appointment requests use the dates described on each row."
        action={
          countsAvailable && (
            <Label color={openCount ? 'warning' : 'default'}>
              {fNumber(openCount)} items to review
            </Label>
          )
        }
      >
        <Scrollbar ariaLabel="Operational checklist activity" sx={{ maxHeight: 540 }}>
          <Stack spacing={2}>
            {(dashboard.delivery || dashboard.pastAppointments) && (
              <Stack spacing={0.5} divider={<Divider />}>
                <Typography variant="subtitle2">Past requested time and failures</Typography>
                {dashboard.delivery && (
                  <DashboardSectionState query={dashboard.delivery} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Delivery exceptions"
                        icon="mdi:message-alert-outline"
                        description={`${formatDeliveryPeriod(data)} · recorded attempts`}
                        count={data.totals.exceptions}
                        severity="error"
                        href={
                          dashboard.canViewHistory
                            ? deliveryHistoryHref(data, CommunicationDeliveryOutcome.Exception)
                            : undefined
                        }
                        action="Review"
                      />
                    )}
                  </DashboardSectionState>
                )}
                {dashboard.pastAppointments && (
                  <DashboardSectionState query={dashboard.pastAppointments} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Past requested appointments"
                        icon="mdi:calendar-alert-outline"
                        description="Pending requests before today's start"
                        count={data.totalCount}
                        severity="error"
                        href={communicationPaths.appointments}
                      />
                    )}
                  </DashboardSectionState>
                )}
              </Stack>
            )}
            {(dashboard.announcements || dashboard.todayAppointments) && (
              <Stack spacing={0.5} divider={<Divider />}>
                <Typography variant="subtitle2">Today</Typography>
                {dashboard.announcements && (
                  <DashboardSectionState query={dashboard.announcements} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Announcements scheduled today"
                        icon="mdi:bullhorn-outline"
                        description="Review upcoming publication"
                        count={data.scheduledToday}
                        severity="warning"
                        href={`${communicationPaths.announcements}?status=Scheduled`}
                      />
                    )}
                  </DashboardSectionState>
                )}
                {dashboard.todayAppointments && (
                  <DashboardSectionState query={dashboard.todayAppointments} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Appointments requested for today"
                        icon="mdi:calendar-today-outline"
                        description="Pending requests with today's requested start"
                        count={data.totalCount}
                        severity="warning"
                        href={communicationPaths.appointments}
                      />
                    )}
                  </DashboardSectionState>
                )}
              </Stack>
            )}
            {(dashboard.futureAppointments ||
              dashboard.awaitingFeedback ||
              dashboard.announcements) && (
              <Stack spacing={0.5} divider={<Divider />}>
                <Typography variant="subtitle2">Other pending work</Typography>
                {dashboard.futureAppointments && (
                  <DashboardSectionState query={dashboard.futureAppointments} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Upcoming appointment requests"
                        icon="mdi:calendar-clock-outline"
                        description="Pending requests with a future requested start"
                        count={data.totalCount}
                        href={communicationPaths.appointments}
                      />
                    )}
                  </DashboardSectionState>
                )}
                {dashboard.awaitingFeedback && (
                  <DashboardSectionState query={dashboard.awaitingFeedback} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Suggestions awaiting feedback"
                        icon="mdi:message-reply-text-outline"
                        description="School and class submissions without feedback · all dates"
                        count={data.totalCount}
                        severity="warning"
                        href={`${communicationPaths.feedback}?hasFeedback=false`}
                      />
                    )}
                  </DashboardSectionState>
                )}
                {dashboard.announcements && (
                  <DashboardSectionState query={dashboard.announcements} height={48}>
                    {(data) => (
                      <WorklistRow
                        title="Announcement drafts"
                        icon="mdi:bullhorn-outline"
                        description="Review message and audience"
                        count={data.draftCount}
                        href={`${communicationPaths.announcements}?status=Draft`}
                      />
                    )}
                  </DashboardSectionState>
                )}
              </Stack>
            )}
            {!dashboard.delivery &&
              !dashboard.canViewAppointments &&
              !dashboard.announcements &&
              !dashboard.awaitingFeedback && (
                <EmptyContent title="No task queues available in your scope" sx={{ py: 4 }} />
              )}
          </Stack>
        </Scrollbar>
      </FormSectionCard>
      <Grid container spacing={1.5} alignItems="stretch">
        {dashboard.setup && (
          <Grid size={{ xs: 12, md: dashboard.recentSchedules ? 6 : 12 }}>
            <SetupReadiness dashboard={dashboard} />
          </Grid>
        )}
        {dashboard.recentSchedules && (
          <Grid size={{ xs: 12, md: dashboard.setup ? 6 : 12 }}>
            <FormSectionCard
              title="Recent schedule delivery exceptions"
              icon="mdi:calendar-alert-outline"
              description="Latest five visible schedule records"
              descriptionTooltip="Notification failures among the latest five visible schedule records you can manage."
              sx={{ height: 1 }}
              action={
                <DashboardLink href={communicationPaths.schedules}>View schedules</DashboardLink>
              }
            >
              <DashboardSectionState query={dashboard.recentSchedules}>
                {(data) => {
                  const managed = data.items.filter(
                    (item) => item.canManage && typeof item.failedCount === 'number'
                  );
                  const failed = managed.filter((item) => (item.failedCount ?? 0) > 0);
                  if (!failed.length)
                    return (
                      <EmptyContent
                        title={
                          managed.length
                            ? 'No failures in the reviewed schedule records'
                            : 'No managed delivery records in this preview'
                        }
                        sx={{ py: 4 }}
                      />
                    );
                  return (
                    <Stack spacing={0.5} divider={<Divider />}>
                      {failed.map((item) => (
                        <WorklistRow
                          key={item.id}
                          title={item.title}
                          icon="mdi:calendar-alert-outline"
                          description={`${item.kind} notification failures`}
                          count={item.failedCount ?? undefined}
                          severity="error"
                          href={scheduleHref(item)}
                          action="Review"
                        />
                      ))}
                    </Stack>
                  );
                }}
              </DashboardSectionState>
            </FormSectionCard>
          </Grid>
        )}
      </Grid>
    </Stack>
  );
}
