import React from 'react';
import { CalendarView } from 'src/sections/calendar/view';
import ScrollableCard from 'src/screens/examination/dashboard/component/custom-scrollable-card';
import {
  Box,
  Grid,
  Card,
  List,
  ListItem,
  Typography,
  ListItemText,
  CircularProgress,
} from '@mui/material';

const AssessmentDashboardOverviewComponent = () => {
  const completedAssessments: string[] = ['one', 'two', 'three'];
  // const pendingAssessments: string[] = ["one", "two", "three"];
  return (
    <Box>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6, lg: 6 }}>
          <ScrollableCard showFilter={false} title="Pending Exams" content={completedAssessments} />
        </Grid>
        <Grid size={{ xs: 12, md: 6, lg: 6 }}>
          <ScrollableCard showFilter={false} title="Pending Exams" content={completedAssessments} />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6, lg: 6 }}>
          <Card sx={{ p: 3, height: '100%' }}>
            <Typography component="span" variant="h6" gutterBottom>
              Average Grades per Assessment
            </Typography>
            <Box display="flex" alignItems="center" mb={2}>
              <Box position="relative" display="inline-flex" mr={2}>
                <CircularProgress
                  variant="determinate"
                  value={73.9}
                  size={60}
                  thickness={4}
                  color="success"
                />
                <Box
                  top={0}
                  left={0}
                  bottom={0}
                  right={0}
                  position="absolute"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                >
                  <Typography variant="caption" component="div">
                    A+
                  </Typography>
                </Box>
              </Box>
              <Typography>Math Assessment</Typography>
            </Box>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6, lg: 6 }}>
          <Card sx={{ p: 3, height: '100%' }}>
            <Typography component="span" variant="h6" gutterBottom>
              Top and Underperforming Students
            </Typography>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, lg: 6 }}>
                <List>
                  {['Top Performing Students', 1, 2, 3].map((value, index) => (
                    <ListItem key={value} disableGutters>
                      <ListItemText
                        sx={{ color: 'success.main' }}
                        primary={index === 0 ? value : `Line item ${value}`}
                      />
                    </ListItem>
                  ))}
                </List>
              </Grid>

              <Grid size={{ xs: 12, lg: 6 }}>
                <List>
                  {['Underperforming Students', 1, 2, 3].map((value, index) => (
                    <ListItem key={value} disableGutters>
                      <ListItemText
                        sx={{ color: 'error.main' }}
                        primary={index === 0 ? value : `Line item ${value}`}
                      />
                    </ListItem>
                  ))}
                </List>
              </Grid>
            </Grid>
          </Card>
        </Grid>
      </Grid>

      <CalendarView />
    </Box>
  );
};

export default AssessmentDashboardOverviewComponent;
