import type { ReactNode } from 'react';

import { useRef, useEffect } from 'react';
import { historyPageSize } from 'src/redux/hr/history-page';
import { List, Alert, Stack, Button, Skeleton, Pagination, Typography } from '@mui/material';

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
  filters?: ReactNode;
  clearFilter?: () => void;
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

export function HrHistory({
  title,
  filters,
  clearFilter,
  description,
  empty,
  page,
  setPage,
  query,
  children,
}: Props) {
  const rows = query.currentData;
  const first = (page - 1) * historyPageSize;
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef(page);
  useEffect(() => {
    if (page !== previousPage.current) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
      previousPage.current = page;
    }
  }, [page]);
  const refresh = () => query.refetch();
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="h6" tabIndex={-1} ref={heading}>
          {title}
        </Typography>
        {!query.isError && (
          <Button color="inherit" disabled={query.isFetching} onClick={refresh}>
            Refresh
          </Button>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {description}
      </Typography>
      {filters}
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
            page > 1 ? (
              <Button color="inherit" onClick={() => setPage(1)}>
                First page
              </Button>
            ) : (
              clearFilter && (
                <Button color="inherit" onClick={clearFilter}>
                  Clear filter
                </Button>
              )
            )
          }
        >
          {page > 1 ? 'No records remain on this page.' : empty}
        </Alert>
      ) : (
        <>
          <Typography role="status" variant="body2" color="text.secondary">
            {first + 1}–{first + rows.items.length} of {rows.totalCount}
          </Typography>
          <List aria-label={title} disablePadding>
            {children}
          </List>
          {rows.totalCount > historyPageSize && (
            <Pagination
              aria-label={`${title} pages`}
              size="small"
              count={Math.ceil(rows.totalCount / historyPageSize)}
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
