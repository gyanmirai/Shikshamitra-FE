'use client';

import { Grid } from '@mui/material';

import { ActivityDashboardCard } from '../dashboard';
import { INITIAL_GROUPS } from '../../dynamicGroupModel';
import { initialActivities } from '../../activityManagementModel';

const icons = {
  groups: 'mdi:account-multiple',
  activity: 'mdi:local-activity',
};

const ActivityDashboardCards = () => (
  <Grid container spacing={1}>
    {/* Statistics Cards */}
    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
      <ActivityDashboardCard
        title="Dynamic Groups"
        icon={icons.groups}
        value={INITIAL_GROUPS.length}
        labels={[]}
        color="primary.main"
        href="/academic/dynamicGroup"
      />
    </Grid>
    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
      <ActivityDashboardCard
        title="Activities"
        icon={icons.activity}
        value={initialActivities.length}
        labels={[]}
        color="secondary.main"
        href="/academic/activityManagement"
      />
    </Grid>
  </Grid>
);

export default ActivityDashboardCards;
