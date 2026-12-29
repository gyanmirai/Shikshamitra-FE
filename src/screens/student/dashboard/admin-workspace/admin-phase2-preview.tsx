import type {
  AdminDashboardInput,
  AdminDashboardPeriod,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import Link from 'next/link';
import { useId } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Stack, Button, Drawer, Divider, IconButton, Typography } from '@mui/material';
import {
  useGetAdminDashboardTaskRecordsQuery,
  useGetAdminDashboardActivityRecordsQuery,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import {
  dashboardSafeHref,
  AdminPhase2Records,
  AdminRecordsSearch,
  useDashboardRecordsSearch,
} from './admin-phase2-records';

export type AdminPreviewRequest = { label: string; href?: string | null } & (
  | { kind: 'queue'; queue: string }
  | { kind: 'activity'; metric: string; period: AdminDashboardPeriod }
);

export function AdminPhase2Preview({
  request,
  scope,
  close,
}: {
  request: AdminPreviewRequest;
  scope: AdminDashboardInput;
  close: () => void;
}) {
  const id = useId();
  const paging = useDashboardRecordsSearch();
  const page = {
    skipCount: paging.page * paging.pageSize,
    maxResultCount: paging.pageSize,
    search: paging.search || undefined,
  };
  const task = useGetAdminDashboardTaskRecordsQuery(
    { ...scope, queue: request.kind === 'queue' ? request.queue : '', ...page },
    { skip: request.kind !== 'queue' }
  );
  const activity = useGetAdminDashboardActivityRecordsQuery(
    {
      ...(request.kind === 'activity'
        ? request.period
        : { ...scope, from: '', to: '', groupBy: 'day' as const }),
      metric: request.kind === 'activity' ? request.metric : '',
      ...page,
    },
    { skip: request.kind !== 'activity' }
  );
  const query = request.kind === 'queue' ? task : activity;
  const data = query.isError ? undefined : query.currentData;
  const href = query.isError
    ? undefined
    : dashboardSafeHref(
        request.kind === 'queue' ? (task.currentData?.queue.href ?? request.href) : request.href
      );

  return (
    <Drawer
      anchor="right"
      open
      onClose={close}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': id,
          sx: {
            width: { xs: '100vw', md: 'min(760px, 92vw)' },
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
          },
        },
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} sx={{ p: 2 }}>
        <Stack spacing={0.25} sx={{ flex: 1 }}>
          <Typography id={id} variant="h6" component="h2">
            {request.label}
          </Typography>
          {data && (
            <Typography variant="body2" color="text.secondary">
              {data.totalCount.toLocaleString()} matching records
            </Typography>
          )}
        </Stack>
        <IconButton onClick={close} aria-label="Close preview">
          <Iconify icon="mdi:close" />
        </IconButton>
      </Stack>
      <Divider />
      <Scrollbar sx={{ flex: 1, minHeight: 0 }} ariaLabel={`${request.label} preview`}>
        <Stack spacing={1.5} sx={{ p: 2 }}>
          <AdminRecordsSearch value={paging.input} onChange={paging.setInput} />
          <AdminPhase2Records
            registerQueue={request.kind === 'queue' && request.queue.startsWith('registers-')}
            studentSnapshot={
              request.kind === 'queue' && request.queue === 'snapshot-active-students'
            }
            rows={data?.items ?? []}
            kind={request.kind === 'queue' ? 'task' : 'activity'}
            title={request.label}
            total={data?.totalCount ?? 0}
            loading={!data && !query.isError}
            refreshing={Boolean(data && query.isFetching)}
            error={query.isError}
            retry={query.refetch}
            pagination={paging}
          />
        </Stack>
      </Scrollbar>
      <Divider />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, p: 2 }}>
        <Button variant="outlined" color="inherit" onClick={close}>
          Close
        </Button>
        {href && !href.startsWith('/student/dashboard') && (
          <Button
            component={Link}
            href={href}
            variant="contained"
            color="inherit"
            endIcon={<Iconify icon="mdi:arrow-right" />}
          >
            View all
          </Button>
        )}
      </Box>
    </Drawer>
  );
}
