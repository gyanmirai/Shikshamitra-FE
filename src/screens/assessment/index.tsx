'use client';

import Link from 'next/link';
import { Iconify } from 'src/components/iconify';
import { Tab, Box, Card, Alert } from '@mui/material';
import { CustomTabs } from 'src/components/custom-tabs';
import { academicPaths } from 'src/constants/academic-menu';
import { usePathname, useSearchParams } from 'next/navigation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import Reports from './reports';
import Setting from './setting';
import GradeBook from './grade-book';
import PendingAssessment from './pending-assessment';
import AssessmentDashboardTab from './dashboard/assessment-dashboard-tab';
import CompletedAssessment from './completed-assessment/completed-assessment';

const TABS = [
  {
    value: 'dashboard',
    icon: 'solar:chart-2-outline',
    label: 'Dashboard',
    component: () => <AssessmentDashboardTab />,
  },
  {
    value: 'pendingAssessment',
    icon: 'mdi:clipboard-clock-outline',
    label: 'Pending Assessment',
    component: () => <PendingAssessment />,
  },
  {
    value: 'completedAssessment',
    icon: 'mdi:clipboard-check-outline',
    label: 'Completed Assessment',
    component: () => <CompletedAssessment />,
  },

  {
    value: 'gradeBook',
    icon: 'mdi:book-open-outline',
    label: 'Grade Book',
    component: () => <GradeBook />,
  },
  {
    value: 'reports',
    icon: 'mdi:file-chart-outline',
    label: 'Reports',
    component: () => <Reports />,
  },

  { value: 'settings', icon: 'mdi:cog-outline', label: 'Settings', component: () => <Setting /> },
];

const AssessmentScreen = () => {
  const params = useSearchParams();
  const pathname = usePathname();
  const current = TABS.find((tab) => tab.value === params.get('tab')) ?? TABS[0];
  const Panel = current.component;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Assessment"
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Examination' },
          { name: 'Assessment' },
        ]}
      />
      <Alert severity="info">This workspace shows sample assessment data.</Alert>
      <Card>
        <CustomTabs
          value={current.value}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Assessment views"
        >
          {TABS.map((tab) => {
            const query = new URLSearchParams(params.toString());
            query.set('tab', tab.value);
            return (
              <Tab
                component={Link}
                href={`${pathname}?${query}`}
                scroll={false}
                key={tab.value}
                id={`assessment-tab-${tab.value}`}
                aria-controls={`assessment-panel-${tab.value}`}
                icon={<Iconify icon={tab.icon} width={16} />}
                iconPosition="start"
                value={tab.value}
                label={tab.label}
              />
            );
          })}
        </CustomTabs>
      </Card>
      <Box
        role="tabpanel"
        id={`assessment-panel-${current.value}`}
        aria-labelledby={`assessment-tab-${current.value}`}
        sx={{ minWidth: 0 }}
      >
        <Panel />
      </Box>
    </Box>
  );
};

export default AssessmentScreen;
