'use client';

import dynamic from 'next/dynamic';
import { Stack } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

import { useAcademicDashboardBalanced } from './insights/use-academic-dashboard-balanced';
import { AcademicInsightsSkeleton } from './insights/components/academic-insights-skeleton';

import type { AcademicBalancedTab } from './dashboard-balanced/academic-balanced-dashboard';

function DashboardLoading() {
  return (
    <Stack spacing={1} sx={{ pb: 2, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Academic Dashboard"
        layout="inline"
        description="Academic insights and permitted workflows for your assigned responsibilities."
        links={[{ name: 'Academics' }, { name: 'Dashboard' }]}
      />
      <AcademicInsightsSkeleton />
    </Stack>
  );
}

const AcademicDesignScreen = dynamic(() => import('./dashboard-design/academic-design-screen'), {
  loading: DashboardLoading,
});

const AcademicBalancedDashboard = dynamic(
  () => import('./dashboard-balanced/academic-balanced-dashboard'),
  { loading: DashboardLoading }
);

export default function AcademicImageDashboard() {
  const dashboard = useAcademicDashboardBalanced();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: AcademicBalancedTab =
    requestedTab === 'analytics' || requestedTab === 'checklist' ? requestedTab : 'overview';

  const tabHref = (tab: AcademicBalancedTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'overview') params.delete('tab');
    else params.set('tab', tab);
    const search = params.toString();
    return search ? `${pathname}?${search}` : pathname;
  };

  if (!dashboard.isStaff) {
    return <AcademicDesignScreen query={dashboard.query} />;
  }

  return (
    <AcademicBalancedDashboard
      dashboard={dashboard}
      activeTab={activeTab}
      tabHref={tabHref}
      onTabChange={(tab) => {
        if (tab !== activeTab) router.push(tabHref(tab), { scroll: false });
      }}
    />
  );
}
