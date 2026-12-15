import React from 'react';
import { Box, Grid, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { AnalyticsWebsiteVisits } from 'src/sections/overview/analytics/analytics-website-visits';

const AssessmentDashboardReportComponent = () => {
  const theme = useTheme();
  return (
    <Box>
      <Typography component="span" variant="h6" gutterBottom>
        Reports Section
      </Typography>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <AnalyticsWebsiteVisits
            title="Distribution of grades"
            chart={{
              categories: ['Maths', 'Physics', 'Chemistry'],
              series: [
                { name: 'A', data: [43, 33, 22] },
                { name: 'B', data: [51, 70, 47] },
                { name: 'C', data: [0, 67, 47] },
              ],
              colors: [
                alpha(theme.palette.primary.dark, 0.8),
                alpha(theme.palette.warning.main, 0.8),
                alpha(theme.palette.error.main, 0.8),
              ],
            }}
            sx={{ height: '100%' }}
          />
        </Grid>
      </Grid>
    </Box>
  );
};

export default AssessmentDashboardReportComponent;
