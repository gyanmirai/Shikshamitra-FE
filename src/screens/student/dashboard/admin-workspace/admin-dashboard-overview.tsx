import type { GrantedPermission } from 'src/utils/permissions';
import type { StudentModuleDashboardLink } from 'src/redux/student/dashboard/student-module-dashboard-types';
import type { StudentModuleDashboardMetric } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState, useEffect } from 'react';
import { fNumber } from 'src/utils/format-number';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Card, Grid, Stack, Skeleton, Typography, useMediaQuery } from '@mui/material';

import {
  DashboardActionLink,
  DashboardActionButton,
  DashboardMetricIcon,
  DashboardRetryButton,
} from './admin-dashboard-panel';

import type { StudentSectionQueries } from '../hooks/use-student-dashboard-sections';

const admissionsAndSetup = [
  {
    id: 'openInquiries',
    section: 'admissions',
    link: 'inquiries',
    label: 'Open inquiries',
    action: 'View inquiries',
    icon: 'mdi:comment-question-outline',
  },
  {
    id: 'pipeline',
    section: 'admissions',
    link: 'applications',
    label: 'Applications in pipeline',
    action: 'View pipeline',
    icon: 'mdi:layers-triple-outline',
  },
  {
    id: 'setup',
    section: 'admissions',
    link: 'onboarding',
    label: 'Setup pending',
    action: 'View setup',
    icon: 'mdi:clipboard-check-outline',
  },
] as const;

const activeStudents = {
  id: 'active',
  section: 'records',
  link: 'directory',
  label: 'Active students',
  action: 'View students',
  icon: 'mdi:account-group-outline',
} as const;

const readyForActivation = {
  id: 'ready',
  section: 'admissions',
  link: 'onboarding',
  label: 'Ready for activation',
  action: 'View students ready for activation',
  icon: 'mdi:account-check-outline',
} as const;

const adminOverview = [...admissionsAndSetup, activeStudents];
const principalOverview = [...admissionsAndSetup, readyForActivation];

export function DashboardAnimatedCount({ value }: { value: number }) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    if (reducedMotion || value === 0) return undefined;
    let animation: number;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 300);
      setDisplayed(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [reducedMotion, value]);

  return (
    <Typography variant="h4" sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
      <Box
        component="span"
        sx={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {fNumber(value)}
      </Box>
      <span aria-hidden>{fNumber(reducedMotion ? value : displayed)}</span>
    </Typography>
  );
}

export function AdminDashboardOverview({
  queries,
  links,
  permissions,
  principal = false,
  onPreview,
}: {
  queries: StudentSectionQueries;
  links: StudentModuleDashboardLink[];
  permissions: GrantedPermission[];
  principal?: boolean;
  onPreview?: (metric: StudentModuleDashboardMetric) => void;
}) {
  const overview = principal ? principalOverview : adminOverview;
  const visible = overview.filter(
    (item) => links.some((link) => link.id === item.link) && !queries[item.section].isUninitialized
  );
  if (!visible.length) return null;

  return (
    <Grid container spacing={1.5} aria-label="Student dashboard totals">
      {visible.map((item) => {
        const query = queries[item.section];
        const metric = !query.isError
          ? query.currentData?.metrics.find(
              (value) => value.id === item.id && hasGrantedPermission(permissions, value.permission)
            )
          : undefined;
        const loading = !query.currentData && !query.isError;
        return (
          <Grid key={item.id} size={{ xs: 12, sm: 6, lg: 12 / visible.length }}>
            <Card
              variant="outlined"
              aria-busy={query.isFetching}
              sx={{
                p: 1.5,
                minHeight: 84,
                height: 1,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <DashboardMetricIcon icon={item.icon} />
              <Stack
                justifyContent="space-between"
                sx={{ alignSelf: 'stretch', minWidth: 0, flex: 1 }}
              >
                <Typography variant="body2" fontWeight={600}>
                  {item.label}
                </Typography>
                {loading ? (
                  <Skeleton width={48} height={31} aria-label={`Loading ${item.label}`} />
                ) : metric && onPreview ? (
                  <Typography variant="h4" sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
                    {fNumber(metric.value)}
                  </Typography>
                ) : metric ? (
                  <DashboardAnimatedCount
                    key={`${metric.href}:${metric.value}`}
                    value={metric.value}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Unavailable
                  </Typography>
                )}
              </Stack>
              {query.isError ? (
                <DashboardRetryButton label={`Retry ${item.label}`} onClick={query.refetch} />
              ) : metric && onPreview ? (
                <DashboardActionButton label={`${item.label}: ${fNumber(metric.value)}. View details`} onClick={() => onPreview(metric)} />
              ) : (
                <DashboardActionLink
                  href={metric?.href}
                  label={item.action}
                  ariaLabel={metric && `${item.label}: ${fNumber(metric.value)}. Open workspace`}
                />
              )}
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}
