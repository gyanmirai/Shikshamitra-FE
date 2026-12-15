import type { ReactNode } from 'react';

import Link, { useLinkStatus } from 'next/link';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Button, Skeleton, IconButton, CircularProgress } from '@mui/material';

import type { StudentSectionQuery } from '../hooks/use-student-dashboard-sections';

export function AdminDashboardPanel({
  title,
  icon,
  description,
  query,
  action,
  actionFullWidthOnMobile,
  children,
}: {
  title: string;
  icon: string;
  description?: string;
  query?: StudentSectionQuery;
  action?: ReactNode;
  actionFullWidthOnMobile?: boolean;
  children: ReactNode;
}) {
  const loading = query && !query.currentData && !query.isError;
  return (
    <FormSectionCard
      title={title}
      icon={icon}
      descriptionTooltip={description}
      action={action}
      actionFullWidthOnMobile={actionFullWidthOnMobile}
      sx={{ display: 'flex', flexDirection: 'column', height: 1, minWidth: 0 }}
      contentSx={{ flex: 1, minWidth: 0 }}
    >
      <Box
        role={query ? 'region' : undefined}
        aria-label={query ? title : undefined}
        aria-busy={query?.isFetching}
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}
      >
        {query?.isError ? (
          <StudentFeedback
            notificationKey="STU-0713"
            presentation="persistent"
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={query.refetch}>
                Retry
              </Button>
            }
          >
            {title} could not be loaded. Other sections remain available.
          </StudentFeedback>
        ) : loading ? (
          <Skeleton variant="rounded" height={200} aria-label={`Loading ${title}`} />
        ) : (
          children
        )}
      </Box>
    </FormSectionCard>
  );
}

const dashboardIconActionSx = {
  width: { xs: 44, sm: 36 },
  height: { xs: 44, sm: 36 },
  color: 'text.secondary',
  cursor: 'pointer',
  flexShrink: 0,
} as const;

export function DashboardActionLink({
  href,
  label,
  ariaLabel = label,
  icon = 'mdi:arrow-right',
}: {
  href?: string;
  label: string;
  ariaLabel?: string;
  icon?: string;
}) {
  return href ? (
    <CustomTooltip title={label} describeChild>
      <IconButton
        component={Link}
        href={href}
        prefetch={false}
        size="small"
        aria-label={ariaLabel}
        sx={dashboardIconActionSx}
      >
        <Iconify icon={icon} width={20} aria-hidden />
      </IconButton>
    </CustomTooltip>
  ) : null;
}

export function DashboardRetryButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <CustomTooltip title={label}>
      <IconButton
        type="button"
        size="small"
        aria-label={label}
        sx={dashboardIconActionSx}
        onClick={onClick}
      >
        <Iconify icon="mdi:refresh" width={20} aria-hidden />
      </IconButton>
    </CustomTooltip>
  );
}

export function DashboardWorkspaceLink({
  href,
  label,
  icon,
  text = 'Open',
  pendingText,
}: {
  href?: string;
  label: string;
  icon: string;
  text?: string;
  pendingText?: string;
}) {
  return href ? (
    <CustomTooltip title={label}>
      <Button
        component={Link}
        href={href}
        prefetch={pendingText ? undefined : false}
        size="small"
        variant="outlined"
        color="inherit"
        aria-label={label}
        startIcon={
          pendingText ? (
            <DashboardNavigationIcon icon={icon} pendingText={pendingText} />
          ) : (
            <Iconify icon={icon} width={16} aria-hidden />
          )
        }
        sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        {text}
      </Button>
    </CustomTooltip>
  ) : null;
}

function DashboardNavigationIcon({ icon, pendingText }: { icon: string; pendingText: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {pending ? (
        <CircularProgress size={16} color="inherit" aria-hidden />
      ) : (
        <Iconify icon={icon} width={16} aria-hidden />
      )}
      <Box
        component="span"
        role="status"
        sx={{ position: 'absolute', width: '1px', height: '1px', clipPath: 'inset(50%)' }}
      >
        {pending ? pendingText : ''}
      </Box>
    </>
  );
}

export function DashboardMetricIcon({ icon }: { icon: string }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: 'grid',
        placeItems: 'center',
        width: 36,
        height: 36,
        flexShrink: 0,
        borderRadius: 0.75,
        color: 'text.secondary',
        bgcolor: 'background.neutral',
      }}
    >
      <Iconify icon={icon} width={20} />
    </Box>
  );
}
