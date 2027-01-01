'use client';

import { useState } from 'react';
import { alpha, useTheme } from '@mui/material/styles';
import CustomSelect from 'src/components/custom-select';
import { Box, Card, Grid, Typography } from '@mui/material';
import { useGetClassLookupQuery } from 'src/redux/class/classApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { AnalyticsWebsiteVisits } from 'src/sections/overview/analytics/analytics-website-visits';

const SubjectPerformanceComparison = () => {
  const [selectedClassId, setClasses1] = useState('');
  const { data: classData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassLookupQuery,
    options: { refetchOnMountOrArgChange: 30 },
  });
  const classes1 = selectedClassId || classData?.items?.[0]?.id || '';
  const theme = useTheme();

  return (
    <Grid size={{ xs: 12, md: 6 }}>
      <Card sx={{ height: '100%', p: 2, boxShadow: 'var(--shadows-2)' }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" gap={1}>
          <Typography variant="subtitle1">Class Comparison</Typography>
          <CustomSelect
            label="Class"
            options={classData?.items || []}
            labelKey="name"
            valueKey="id"
            onChange={(val) => setClasses1(val as string)}
            value={classes1}
            formControlProps={{ sx: { width: '100%', maxWidth: '150px' } }}
          />
          <CustomSelect
            label="Subject"
            options={[
              { value: 'Math', label: 'Math' },
              { value: 'Science', label: 'Science' },
              { value: 'English', label: 'English' },
              { value: 'History', label: 'History' },
            ]}
            onChange={() => {}}
            value=""
            formControlProps={{ sx: { width: '100%', maxWidth: '150px' } }}
          />
        </Box>
        <AnalyticsWebsiteVisits
          title=""
          chart={{
            categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
            series: [
              { name: 'Class 10-A', data: [43, 33, 22, 37, 67, 68, 37, 24, 55] },
              { name: 'Class 10-B', data: [51, 70, 47, 67, 40, 37, 24, 70, 24] },
              { name: 'Class 10-C', data: [51, 67, 47, 97, 40, 57, 24, 60, 24] },
            ],
            colors: [
              alpha(theme.palette.primary.dark, 0.8),
              alpha(theme.palette.warning.main, 0.8),
              alpha(theme.palette.error.main, 0.8),
            ],
          }}
          sx={{ height: '100%', boxShadow: 'none' }}
        />
      </Card>
    </Grid>
  );
};

export default SubjectPerformanceComparison;
