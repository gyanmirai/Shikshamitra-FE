import type { ReactNode } from 'react';

import { Stack, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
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
}: {
  children: ReactNode;
  queries?: DashboardQuery[];
}) {
  const activeQueries = queries.filter((query) => !query.isUninitialized);
  const refreshing = activeQueries.some((query) => query.isFetching);

  return (
    <Stack spacing={1.5} sx={{ pb: 2, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Finance Dashboard"
        description="Review fee balances, finance work and activity within your academic scope."
        links={[{ name: 'Finance', href: financePaths.dashboard }, { name: 'Dashboard' }]}
        action={
          activeQueries.length > 0 && (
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
          )
        }
      />
      {children}
    </Stack>
  );
}
