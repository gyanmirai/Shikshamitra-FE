'use client';

import { useSession } from 'next-auth/react';
import { Alert, Skeleton } from '@mui/material';

import FinanceRoleDashboard from './FinanceRoleDashboard';
import FinanceAdminDashboard from '../FinanceAdminDashboard';
import { resolveFinanceDashboardView } from '../FinanceAdminDashboard/finance-dashboard-routing';

export default function FinanceDashboardEntry() {
  const { data: session, status } = useSession();
  if (status === 'loading') {
    return <Skeleton aria-label="Loading finance access" variant="rounded" height={145} />;
  }

  const view = resolveFinanceDashboardView(session);
  if (view === 'admin') return <FinanceAdminDashboard />;
  if (view === 'staff') {
    return <Alert severity="info">A finance dashboard is unavailable for your current role.</Alert>;
  }

  return <FinanceRoleDashboard view={view} />;
}
