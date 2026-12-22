import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { notificationPageSize } from 'src/redux/hr/notification-history-api';
import { List, Alert, Stack, Button, Skeleton, Pagination, Typography } from '@mui/material';

import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';

export function useNotificationAccess() {
  const session = useStaffSessionOwner();
  const { permissions, sessionContext, user } = useSelector((state: RootState) => state.auth);
  const owner =
    session && session === `${sessionContext?.tenantId}:${user?.sub}` ? session : undefined;
  return {
    owner,
    view: hasGrantedPermission(permissions, hrPermissions.notificationActions.view),
    invitations: hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.View`),
    edit:
      hasGrantedPermission(permissions, hrPermissions.notificationActions.add) &&
      hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.Edit`),
  };
}

export function ReadFailure({ error, retry }: { error: unknown; retry: () => void }) {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 403 || error.status === 401)
  ) {
    return (
      <Alert severity="warning">
        Access is restricted. Ask a school administrator to review your permissions and school-wide
        access.
      </Alert>
    );
  }
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={retry}>
          Retry
        </Button>
      }
    >
      Could not load this information.
    </Alert>
  );
}

type Props = {
  title: string;
  description: string;
  empty: string;
  page: number;
  setPage: (page: number) => void;
  query: {
    isFetching: boolean;
    isError: boolean;
    error?: unknown;
    currentData?: { items: unknown[]; totalCount: number };
    refetch: () => void;
  };
  children: ReactNode;
};

export function NotificationHistory({
  title,
  description,
  empty,
  page,
  setPage,
  query,
  children,
}: Props) {
  const rows = query.currentData;
  const refresh = () => query.refetch();
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="h6">{title}</Typography>
        {!query.isError && (
          <Button color="inherit" disabled={query.isFetching} onClick={refresh}>
            Refresh
          </Button>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {description}
      </Typography>
      {query.isFetching ? (
        <Stack role="status" aria-label={`Loading ${title}`} spacing={1}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={68} />
          ))}
        </Stack>
      ) : query.isError ? (
        <ReadFailure error={query.error} retry={refresh} />
      ) : !rows?.items.length ? (
        <Alert
          severity="info"
          action={
            page > 1 && (
              <Button color="inherit" onClick={() => setPage(1)}>
                First page
              </Button>
            )
          }
        >
          {page > 1 ? 'No records remain on this page.' : empty}
        </Alert>
      ) : (
        <>
          <List aria-label={title} disablePadding>
            {children}
          </List>
          {rows.totalCount > notificationPageSize && (
            <Pagination
              aria-label={`${title} pages`}
              count={Math.ceil(rows.totalCount / notificationPageSize)}
              page={page}
              siblingCount={0}
              onChange={(_, next) => setPage(next)}
            />
          )}
        </>
      )}
    </Stack>
  );
}
