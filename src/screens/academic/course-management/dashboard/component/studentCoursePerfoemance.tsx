'use client';

import type { StandardLookupOption, StandardLookupDivision } from 'src/redux/class/classApi';

import { useState } from 'react';
import { alpha, useTheme } from '@mui/material/styles';
import CustomSelect from 'src/components/custom-select';
import { Box, Grid, Card, Typography } from '@mui/material';
import { useGetClassLookupQuery } from 'src/redux/class/classApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { AnalyticsWebsiteVisits } from 'src/sections/overview/analytics/analytics-website-visits';
import { AnalyticsCurrentVisits } from 'src/sections/overview/analytics/analytics-current-visits';

const StudentCoursePerfoemance = () => {
  const [classes3, setClasses3] = useState<string>('');
  const [classes4, setClasses4] = useState<string>('');
  // const [classes5, setClasses5] = useState<string>('All');
  const [division, setDivision] = useState<string>('');
  const [divisionOptions, setDivisionOptions] = useState<StandardLookupDivision[]>([]);
  const { data: classData, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassLookupQuery,
    options: { refetchOnMountOrArgChange: 30 },
  });
  const classOptions: StandardLookupOption[] = classData?.items ?? [];
  const theme = useTheme();
  return (
    <Grid container spacing={1} mt={1}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <Card sx={{ alignItems: 'center', p: 2, height: '100%' }}>
          <Box display="flex" justifyContent="space-between" alignItems="flex-end">
            <Typography variant="subtitle1">Class Wise Performance</Typography>
            <Box display="flex" gap={1}>
              <CustomSelect
                options={classOptions}
                value={classes4}
                onChange={(val) => {
                  const selectedClass = classOptions.find((item) => item.id === val);
                  setClasses4(val as string);
                  setDivisionOptions(selectedClass?.divisions || []);
                  setDivision('');
                }}
                label="Class"
                isLoading={isLoading}
                labelKey="name"
                valueKey="id"
                formControlProps={{ sx: { minWidth: 120 } }}
              />
              <CustomSelect
                label="Division"
                labelKey="name"
                valueKey="id"
                options={divisionOptions}
                value={division}
                onChange={(val) => {
                  setDivision(val as string);
                }}
                formControlProps={{ sx: { minWidth: 120 } }}
              />
            </Box>
          </Box>

          <AnalyticsCurrentVisits
            title=""
            chart={{
              series: [
                { label: 'Course 1', value: 35 },
                { label: 'Course 2', value: 25 },
                { label: 'Course 3', value: 15 },
                { label: 'Course 4', value: 50 },
              ],
            }}
            sx={{ boxShadow: 'none' }}
          />
        </Card>
      </Grid>

      <Grid size={{ xs: 12, sm: 6 }}>
        <Card sx={{ height: '100%', p: 2, boxShadow: 'var(--shadows-2)' }}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle1">No of Chapters for subject</Typography>
            <CustomSelect
              label="Class"
              options={classOptions}
              labelKey="name"
              valueKey="id"
              onChange={(val) => setClasses3(val as string)}
              value={classes3}
              formControlProps={{ sx: { minWidth: 120 } }}
            />
          </Box>
          <AnalyticsWebsiteVisits
            title=""
            chart={{
              categories: ['Math', 'Science', 'History', 'ENG', 'Social Science', 'Gujarati'],
              series: [{ name: 'Chapters', data: [43, 33, 22, 37, 10, 16] }],
              colors: [alpha(theme.palette.primary.dark, 0.8)],
              options: { legend: { show: false, position: 'top' } },
            }}
            sx={{ height: '100%', boxShadow: 'none' }}
          />
        </Card>
      </Grid>
    </Grid>
  );
};

export default StudentCoursePerfoemance;
