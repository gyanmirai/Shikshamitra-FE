'use client';

import type React from 'react';
import type { BreadcrumbsLinkProps } from 'src/components/custom-breadcrumbs';
import type { HRDashboardPreview, HRDashboardPreviewStatus } from 'src/redux/hr/hrDashboardApi';

import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, Typography, LinearProgress } from '@mui/material';

type Props = {
  title?: string;
  subtitle?: string;
  ancestors?: BreadcrumbsLinkProps[];
  preview?: HRDashboardPreview;
  isFetching?: boolean;
  requestError?: string;
  isRefreshing?: boolean;
  onRefresh: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
};

const isRefreshRunning = (status?: HRDashboardPreviewStatus) => status === 'Refreshing';

const formatRefreshTime = (value?: string | null) => fDateTime(value) || 'Not refreshed yet';

const formatScheduleTime = (value?: string | null) => fDateTime(value) || 'tomorrow morning';

export const HrDashboardPreviewShell = ({
  title,
  subtitle,
  ancestors = [],
  preview,
  isFetching = false,
  requestError,
  isRefreshing = false,
  onRefresh,
  actions,
  children,
}: Props) => {
  const refreshing = !requestError && (isRefreshRunning(preview?.status) || isRefreshing);
  const failed = Boolean(requestError) || preview?.status === 'Failed';
  const hasSnapshot = Boolean(preview?.lastSuccessfulRefreshAt || preview?.lastRefreshedAt);
  const freshness = failed
    ? hasSnapshot
      ? 'Refresh failed. Showing saved data'
      : 'Snapshot unavailable'
    : refreshing
      ? 'Refresh in progress'
      : hasSnapshot
        ? 'Saved snapshot'
        : 'No saved snapshot';
  const heading = title || 'HR Dashboard';
  const description =
    subtitle || 'Monitor workforce health, daily attendance, leave actions, and payroll readiness.';
  const breadcrumbLinks = [...ancestors, { name: heading }];

  return (
    <Box
      data-testid="hr-dashboard-shell"
      sx={{ display: 'flex', minWidth: 0, flexDirection: 'column', gap: 2, pb: 2 }}
    >
      <CustomBreadcrumbs
        heading={heading}
        headingComponent="h1"
        description={description}
        links={breadcrumbLinks}
        action={
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="flex-end">
            {actions}
            <Button
              variant="contained"
              size="small"
              onClick={onRefresh}
              disabled={refreshing || isFetching}
              startIcon={<Iconify icon="mdi:refresh" aria-hidden />}
              aria-label={refreshing ? 'Refreshing HR dashboard' : 'Refresh HR dashboard'}
              sx={{ flexShrink: 0 }}
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          </Stack>
        }
      />

      <Stack
        component="section"
        aria-label="Dashboard freshness"
        direction="row"
        spacing={{ xs: 1, sm: 2 }}
        useFlexGap
        flexWrap="wrap"
        alignItems="center"
        sx={{
          minHeight: 24,
          color: 'text.secondary',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center" aria-live="polite">
          <Box
            aria-hidden
            sx={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              bgcolor: failed
                ? 'warning.main'
                : refreshing || !hasSnapshot
                  ? 'info.main'
                  : 'success.main',
              flexShrink: 0,
            }}
          />
          <Typography variant="caption" color="text.secondary">
            {freshness}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Last refreshed:{' '}
          {formatRefreshTime(preview?.lastSuccessfulRefreshAt || preview?.lastRefreshedAt)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Next refresh: {formatScheduleTime(preview?.nextScheduledRefreshAt)}
        </Typography>
      </Stack>

      {refreshing ? <LinearProgress aria-label="Refreshing HR dashboard" /> : null}
      {failed ? (
        <Alert severity={hasSnapshot ? 'warning' : 'error'}>
          {requestError || 'The last dashboard refresh failed.'}
          {!requestError && preview?.lastError ? <div>{preview.lastError}</div> : null}
        </Alert>
      ) : null}
      {preview?.isStale && preview?.status === 'Ready' ? (
        <HrNotice severity="info">
          This snapshot is older than 24 hours. A fresh view is being prepared automatically. You
          can keep working with the saved data meanwhile.
        </HrNotice>
      ) : null}
      {preview?.status === 'Empty' ? (
        <HrNotice severity="info">
          The first saved HR dashboard snapshot is being prepared automatically. The next scheduled
          refresh is around {formatScheduleTime(preview.nextScheduledRefreshAt)}.
        </HrNotice>
      ) : null}

      {children}
    </Box>
  );
};
