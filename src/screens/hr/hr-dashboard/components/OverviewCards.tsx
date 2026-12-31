'use client';

import type { ReactNode } from 'react';
import type { OperationalOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { RouterLink } from 'src/routes/components';
import { Link, Stack, Divider, Typography } from '@mui/material';
import {
  Figure,
  plural,
  PersonList,
  SegmentBar,
  formatCount,
  formatMonth,
  SegmentLegend,
  formatDayMonth,
  describeListed,
  PayrollProgress,
  SectionSkeleton,
  DashboardSection,
  formatLeaveDates,
  SectionStateMessage,
} from 'src/screens/hr/components/dashboard';

import type { DashboardLinks } from '../attention-items';

type CardProps = { data?: OperationalOverview; links: DashboardLinks };

export function PayrollCard({ data, links }: CardProps) {
  const cycle = data?.payrollState === 'Available' ? data.payroll : undefined;
  return (
    <DashboardSection
      icon="mdi:cash-multiple"
      title={cycle ? `${formatMonth(cycle.month)} Payroll` : 'Payroll'}
      link={links.payroll ? { href: links.payroll, label: 'Open payroll' } : undefined}
    >
      {!data ? (
        <SectionSkeleton />
      ) : !cycle ? (
        <SectionStateMessage state={data.payrollState} subject="Payroll" />
      ) : (
        <PayrollProgress cycle={cycle} />
      )}
    </DashboardSection>
  );
}

export function AwayCard({ data, links }: CardProps) {
  const leave = data?.leaveState === 'Available' ? data.leave : undefined;
  const listed = leave && describeListed(leave.upcoming.length, leave.upcomingCount);
  return (
    <DashboardSection
      icon="mdi:calendar-clock-outline"
      title="Who’s Away"
      description="Approved leave, next 7 days"
      link={links.leaveCenter ? { href: links.leaveCenter, label: 'Open Leave Center' } : undefined}
    >
      {!data ? (
        <SectionSkeleton />
      ) : !leave ? (
        <SectionStateMessage state={data.leaveState} subject="Leave" />
      ) : (
        <Stack spacing={1.5}>
          <Figure value={formatCount(leave.awayToday)}>away today</Figure>
          {leave.upcoming.length > 0 ? (
            <PersonList
              label="Approved leave in the next 7 days"
              rows={leave.upcoming.map((row) => ({
                id: row.leaveId,
                name: row.name,
                secondary: row.department,
                trailing: formatLeaveDates(row, data.asOfDate),
              }))}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No approved leave in the next 7 days.
            </Typography>
          )}
          {listed && (
            <Typography variant="body2" color="text.secondary">
              {listed}.
            </Typography>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}

function PeopleRow({
  label,
  href,
  children,
}: {
  label: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <Stack spacing={0.25}>
      <Typography component="h3" variant="subtitle2">
        {href ? (
          <Link
            component={RouterLink}
            href={href}
            color="inherit"
            underline="always"
            sx={{ py: { xs: 1, md: 0 }, display: 'inline-block' }}
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </Typography>
      {children}
    </Stack>
  );
}

export function PeopleCard({
  data,
  links,
  visible,
}: CardProps & { visible: { workforce: boolean; onboarding: boolean; appraisal: boolean } }) {
  const workforce = data?.workforceState === 'Available' ? data.workforce : undefined;
  const { onboarding, appraisal } = data ?? {};
  const split = workforce
    ? ([
        { key: 'teaching', label: 'Teaching', value: workforce.teaching, tone: 'done2' },
        { key: 'other', label: 'Non-teaching', value: workforce.nonTeaching, tone: 'neutral' },
      ] as const)
    : [];
  return (
    <DashboardSection
      icon="mdi:account-group-outline"
      title="People"
      link={links.staff ? { href: links.staff, label: 'Open Staff Directory' } : undefined}
    >
      {!data ? (
        <SectionSkeleton />
      ) : (
        <Stack spacing={2} divider={<Divider flexItem />}>
          {visible.workforce &&
            (workforce ? (
              <Stack spacing={2}>
                <Figure value={formatCount(workforce.activeStaff)}>
                  active staff
                  {workforce.joinedThisMonth > 0 &&
                    `, ${formatCount(workforce.joinedThisMonth)} joined this month`}
                </Figure>
                {workforce.activeStaff > 0 && (
                  <>
                    <SegmentBar label="Staff split" segments={[...split]} />
                    <SegmentLegend columns={2} segments={[...split]} />
                  </>
                )}
              </Stack>
            ) : (
              <SectionStateMessage state={data.workforceState} subject="Staff count" />
            ))}
          {visible.onboarding && (
            <PeopleRow
              label="Onboarding"
              href={data.capabilities.canOpenOnboarding ? links.onboarding : undefined}
            >
              {data.onboardingState === 'Available' && onboarding ? (
                <Typography variant="body2" color="text.secondary">
                  {onboarding.readyCount + onboarding.inProgressCount > 0
                    ? `${formatCount(onboarding.readyCount)} ready to onboard, ${formatCount(onboarding.inProgressCount)} in progress`
                    : 'No open applications'}
                </Typography>
              ) : (
                <SectionStateMessage
                  state={data.onboardingState}
                  subject="Onboarding"
                  reason={data.onboardingUnavailableReason}
                />
              )}
            </PeopleRow>
          )}
          {visible.appraisal && (
            <PeopleRow label="Appraisals" href={links.appraisals}>
              {data.appraisalState === 'Available' && appraisal ? (
                <Typography variant="body2" color="text.secondary">
                  {appraisal.pendingCount > 0
                    ? `${plural(appraisal.pendingCount, 'review')} open, ${formatCount(appraisal.overdueCount)} overdue`
                    : 'No open reviews'}
                  {appraisal.nextDeadline && `, next due ${formatDayMonth(appraisal.nextDeadline)}`}
                </Typography>
              ) : (
                <SectionStateMessage state={data.appraisalState} subject="Appraisals" />
              )}
            </PeopleRow>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}
