'use client';

import type { TabComponentType } from 'src/screens/hr/leave-request';

import { Box, Grid, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import StudentVsClass from './component/studentVsClass';
import ClassComparison from './component/classComparison';
import StudentPerformance from './component/studentPerformance';
import { StudentSubjectPerformace } from './component/studentSubjectPerformance';
import SubjectPerformanceComparison from './component/subjectPerformanceComparison';

const ComparativeAnalytics = (props: TabComponentType) => (
    <Box>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Comparative Analytics"
        links={[
          { name: 'Academics' },
          { name: 'Student Progress Analytics' },
          { name: 'Comparative Analytics' },
        ]}
      />
      <Grid container spacing={1}>
        <SubjectPerformanceComparison />
        <ClassComparison />
        <StudentVsClass />
        <StudentPerformance />
        <Grid size={12}>
          <Typography variant="h6">Subject Comparison</Typography>
          <StudentSubjectPerformace />
        </Grid>
      </Grid>
    </Box>
  );

export default ComparativeAnalytics;
