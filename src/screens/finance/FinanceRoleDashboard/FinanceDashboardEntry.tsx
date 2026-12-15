'use client';

import { useSession } from 'next-auth/react';
import { Alert, Skeleton } from '@mui/material';

import FinanceRoleDashboard from './FinanceRoleDashboard';
import FinanceAdminDashboard from '../FinanceAdminDashboard';
import FinanceDashboardLayout from '../components/FinanceDashboardLayout';
import { resolveFinanceDashboardView } from '../FinanceAdminDashboard/finance-dashboard-routing';

export default function FinanceDashboardEntry() {
  const { data: session, status } = useSession();
  if (status === 'loading') {
    return (
      <FinanceDashboardLayout>
        <Skeleton aria-label="Loading finance access" variant="rounded" height={145} />
      </FinanceDashboardLayout>
    );
  }

  const view = resolveFinanceDashboardView(session);
  if (view === 'admin') return <FinanceAdminDashboard />;
  if (view === 'staff') {
    return (
      <FinanceDashboardLayout>
        <Alert severity="info">A finance dashboard is unavailable for your current role.</Alert>
      </FinanceDashboardLayout>
    );
  }

  return <FinanceRoleDashboard view={view} />;
}
