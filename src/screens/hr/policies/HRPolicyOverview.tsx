'use client';

import type { RootState, AppDispatch } from 'src/redux/store';

import Link from 'next/link';
import { useId } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { leaveApi } from 'src/redux/hr/leaveApi';
import { Iconify } from 'src/components/iconify';
import { useSelector, useDispatch } from 'react-redux';
import { hrPolicyApi } from 'src/redux/hr/hr-policy-api';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { hasNavigationPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { Box, Card, Alert, Stack, Skeleton, Typography, CardActionArea } from '@mui/material';

import { POLICY_PAGE_SIZE } from './hr-policy-workspace.constants';
import { HRSetupReviewChecklist } from './components/HRSetupReviewChecklist';

const policyTasks = [
  {
    title: 'Work Calendars',
    icon: 'mdi:calendar-month-outline',
    href: hrPaths.policies.calendars,
    permission: hrPermissions.policies.calendars,
    view: hrPermissions.policyActions.view,
    endpoint: 'getWorkCalendarPolicies',
    description: 'Set working days, weekly days off, and holidays.',
  },
  {
    title: 'Attendance Policies',
    icon: 'mdi:account-clock-outline',
    href: hrPaths.policies.attendance,
    permission: hrPermissions.policies.attendance,
    view: hrPermissions.policyActions.view,
    endpoint: 'getAttendancePolicies',
    description: 'Set a calendar, attendance thresholds, and holiday work rules.',
  },
  {
    title: 'Payroll Policies',
    icon: 'mdi:cash-sync',
    href: hrPaths.policies.payroll,
    permission: hrPermissions.policies.payroll,
    view: hrPermissions.policyActions.view,
    endpoint: 'getPayrollPolicies',
    description: 'Choose a calendar and define which days count for payroll.',
  },
  {
    title: 'Leave Policies',
    icon: 'mdi:calendar-text-outline',
    href: hrPaths.policies.leavePolicies,
    permission: hrPermissions.policies.leavePolicies,
    view: hrLeavePolicyPermissions.view,
    endpoint: 'getLeavePolicies',
    description: 'Set leave allowances and approvals. Payroll rules count leave days.',
  },
] as const;

function PolicyLinkCard({
  title,
  description,
  icon,
  href,
  onPrefetch,
  horizontal = false,
}: {
  title: string;
  description: string;
  icon: string;
  href: string;
  onPrefetch?: () => void;
  horizontal?: boolean;
}) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Card variant="outlined" sx={{ height: '100%', borderRadius: 2, boxShadow: 'none' }}>
      <CardActionArea
        component={Link}
        href={href}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onMouseEnter={onPrefetch}
        onFocus={onPrefetch}
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'auto minmax(0, 1fr) auto',
            sm: horizontal ? 'auto minmax(0, 1fr) auto' : 'minmax(0, 1fr) auto',
          },
          gridTemplateRows: { xs: 'auto', sm: horizontal ? 'auto' : 'auto 1fr' },
          alignItems: { xs: 'center', sm: horizontal ? 'center' : 'start' },
          gap: 1.5,
          p: { xs: 1.75, sm: 2.5 },
          height: '100%',
          '&.Mui-focusVisible': { outlineOffset: -3 },
          '&:hover .policy-link-arrow, &.Mui-focusVisible .policy-link-arrow': {
            color: 'primary.main',
          },
        }}
      >
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 40,
            height: 40,
            borderRadius: 1.25,
            color: horizontal ? 'text.secondary' : 'primary.main',
            bgcolor: horizontal
              ? 'action.hover'
              : (theme) =>
                  theme.vars
                    ? varAlpha(theme.vars.palette.primary.mainChannel, 0.12)
                    : alpha(theme.palette.primary.main, 0.12),
          }}
        >
          <Iconify icon={icon} width={22} aria-hidden />
        </Box>
        <Stack
          spacing={0.5}
          sx={{
            gridColumn: { xs: 2, sm: horizontal ? 2 : '1 / -1' },
            gridRow: { xs: 1, sm: horizontal ? 1 : 2 },
          }}
        >
          <Typography
            component={horizontal ? 'h2' : 'h3'}
            id={titleId}
            variant="subtitle1"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {title}
          </Typography>
          <Typography id={descriptionId} variant="body2" color="text.secondary">
            {description}
          </Typography>
        </Stack>
        <Iconify
          className="policy-link-arrow"
          icon="mdi:arrow-right"
          width={19}
          aria-hidden
          sx={{
            gridColumn: { xs: 3, sm: horizontal ? 3 : 2 },
            gridRow: 1,
            alignSelf: 'center',
            color: 'text.secondary',
          }}
        />
      </CardActionArea>
    </Card>
  );
}

export default function HRPolicyOverview() {
  const dispatch = useDispatch<AppDispatch>();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { currentYear: academicYear, academicYearReady } = useSelector((state: RootState) => state.globalState);
  const availableTasks = policyTasks.filter(({ permission, view }) =>
    hasNavigationPermission(permissions, permission, [view])
  );
  const canOpenAssignments = hasNavigationPermission(
    permissions,
    hrPermissions.policies.assignments,
    [hrPermissions.policyActions.view]
  );

  const prefetchPolicyPage = (endpoint: (typeof policyTasks)[number]['endpoint']) => {
    if (!academicYear?.id) return;
    const academicYearId = academicYear.id;
    if (endpoint === 'getLeavePolicies') {
      dispatch(
        leaveApi.util.prefetch(
          endpoint,
          {
            academicYearId,
            page: 1,
            pageSize: POLICY_PAGE_SIZE,
            archivedOnly: false,
          },
          { ifOlderThan: 30 }
        )
      );
    } else {
      dispatch(
        hrPolicyApi.util.prefetch(
          endpoint,
          {
            academicYearId,
            maxResultCount: POLICY_PAGE_SIZE,
            skipCount: 0,
            isArchived: false,
          },
          { ifOlderThan: 30 }
        )
      );
    }
  };

  return (
    <Stack spacing={2.5} sx={{ width: 1, minWidth: 0, maxWidth: 1440, mx: 'auto', pb: 3 }}>
      <CustomBreadcrumbs
        heading="Policies & Rules"
        headingComponent="h1"
        layout="inline"
        description="Manage school defaults and see which policies apply to staff."
        descriptionDisplay="visible"
        links={[{ name: 'Overview' }]}
        action={
          academicYear?.id && academicYear.name ? (
            <Label startIcon={<Iconify icon="mdi:calendar-outline" aria-hidden />}>
              Academic year {academicYear.name}
            </Label>
          ) : undefined
        }
        sx={{ px: 1 }}
      />
      {availableTasks.length > 0 || canOpenAssignments ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              lg: 'minmax(0, 1.65fr) minmax(0, 1fr)',
            },
            alignItems: 'start',
            gap: { xs: 2.5, lg: 3 },
            '& > :only-child': { gridColumn: '1 / -1' },
          }}
        >
          <Stack spacing={2}>
            {availableTasks.length > 0 && (
              <Stack component="section" aria-labelledby="policy-defaults-heading" spacing={1.25}>
                <Typography id="policy-defaults-heading" component="h2" variant="h6" sx={{ px: 1 }}>
                  School Defaults
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      sm: 'repeat(2, minmax(0, 1fr))',
                    },
                    gap: 1.5,
                    listStyleType: 'none',
                    m: 0,
                    p: 0,
                    '& > :only-child': { gridColumn: '1 / -1' },
                  }}
                >
                  {availableTasks.map(({ title, icon, href, description, endpoint }) => (
                    <Box component="li" key={href}>
                      <PolicyLinkCard
                        title={title}
                        icon={icon}
                        href={href}
                        description={description}
                        onPrefetch={() => prefetchPolicyPage(endpoint)}
                      />
                    </Box>
                  ))}
                </Box>
              </Stack>
            )}
            {canOpenAssignments && (
              <PolicyLinkCard
                title="Staff & Group Exceptions"
                icon="mdi:account-switch-outline"
                description="Assign different policies to staff or groups for a set period."
                href={hrPaths.policies.assignments}
                horizontal
              />
            )}
          </Stack>
          {academicYear?.id ? (
            <HRSetupReviewChecklist
              academicYearId={academicYear.id}
              yearStart={academicYear.startDate}
              yearEnd={academicYear.endDate}
            />
          ) : !academicYearReady ? (
            <Skeleton variant="rounded" height={42} aria-label="Loading academic year" />
          ) : (
            <Alert severity="info" variant="outlined">
              Select an academic year to review policies.
            </Alert>
          )}
        </Box>
      ) : (
        <Alert severity="info" variant="outlined">
          No policy settings are available with your current permissions.
        </Alert>
      )}
    </Stack>
  );
}
