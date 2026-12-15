'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { Stack, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';

const ExaminationDashboardOverviewComponent = (_props: TabComponentType) => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canViewSchedule = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.schedule}.View`
  );
  const canViewReports = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.reports}.View`
  );

  return (
    <CustomBreadcrumbs
      heading="Examination Dashboard"
      description="Review scheduled examinations and open the schedule or reports."
      links={[
        { name: 'Academics', href: academicPaths.dashboard },
        { name: 'Examination' },
        { name: 'Dashboard' },
      ]}
      action={
        <Stack
          direction="row"
          useFlexGap
          spacing={1}
          sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}
        >
          {canViewReports && (
            <Button
              component={Link}
              href={academicPaths.examination.reports}
              size="small"
              color="inherit"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.report} />}
            >
              View reports
            </Button>
          )}
          {canViewSchedule && (
            <Button
              component={Link}
              href={academicPaths.examination.schedule}
              size="small"
              variant="contained"
              startIcon={<Iconify icon="mdi:calendar-outline" />}
            >
              Open exam schedule
            </Button>
          )}
        </Stack>
      }
    />
  );
};

export default ExaminationDashboardOverviewComponent;
