import type { ReactNode } from 'react';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Stack, Button, Typography } from '@mui/material';
import { financePaths } from 'src/constants/finance-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

type DashboardQuery = {
  isUninitialized: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

export default function FinanceDashboardLayout({
  children,
  queries = [],
  controls,
  updatedAt,
}: {
  children: ReactNode;
  queries?: DashboardQuery[];
  controls?: ReactNode;
  updatedAt?: number;
}) {
  const activeQueries = queries.filter((query) => !query.isUninitialized);
  const refreshing = activeQueries.some((query) => query.isFetching);

  return (
    <Stack spacing={1.5} sx={{ pb: 2, minWidth: 0, ...(controls && { height: 1, minHeight: 0 }) }}>
      <CustomBreadcrumbs
        heading="Finance Dashboard"
        description="Review fee balances, finance work and activity within your academic scope."
        links={[{ name: 'Finance', href: financePaths.dashboard }, { name: 'Dashboard' }]}
        action={
          activeQueries.length > 0 && (
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              {updatedAt && (
                <Typography variant="caption" color="text.secondary">
                  Updated {new Date(updatedAt).toLocaleString()}
                </Typography>
              )}
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                disabled={refreshing}
                startIcon={<Iconify icon="mdi:refresh" aria-hidden />}
                onClick={() => activeQueries.forEach((query) => query.refetch())}
              >
                Refresh
              </Button>
            </Stack>
          )
        }
      />
      {controls ? (
        <>
          <Stack spacing={1.5} sx={{ flexShrink: 0 }}>
            {controls}
          </Stack>
          <Scrollbar ariaLabel="Finance dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
            <Stack spacing={1.5} sx={{ pb: 2, minWidth: 0 }}>
              {children}
            </Stack>
          </Scrollbar>
        </>
      ) : (
        children
      )}
    </Stack>
  );
}
