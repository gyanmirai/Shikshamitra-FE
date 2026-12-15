'use client';

import type { TabComponentType } from 'src/screens/hr/leave-request';

import { Box } from '@mui/material';

import ExaminationDashboardOverviewComponent from './component/examination-dashboard-overview-component';
import ExaminationDashboardExamlistComponent from './component/examination-dashboard-examlist-component';

const ExaminationDashboardTab = (props: TabComponentType) => (
  <Box
    sx={{ display: 'flex', flexDirection: 'column', gap: 1, height: 1, minHeight: 0, minWidth: 0 }}
  >
    <ExaminationDashboardOverviewComponent {...props} />
    <ExaminationDashboardExamlistComponent {...props} />
  </Box>
);

export default ExaminationDashboardTab;
