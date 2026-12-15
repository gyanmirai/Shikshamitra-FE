'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { academicPaths, academicPermissions } from 'src/constants/academic-menu';

const GradingAndAnalytics = (_props: TabComponentType) => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canViewReports = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.reports}.View`
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Student Performance and Analytics"
        description="Find examination results and student performance reports."
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Examination' },
          { name: 'Student Performance and Analytics' },
        ]}
      />
      <EmptyContent
        filled
        title="Live analytics are unavailable on this page"
        description={
          canViewReports
            ? 'Open Examination Reports for student results, subject performance, and ranking reports.'
            : undefined
        }
        action={
          canViewReports ? (
            <Button
              component={Link}
              href={academicPaths.examination.reports}
              size="small"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.report} />}
            >
              Open examination reports
            </Button>
          ) : undefined
        }
      />
    </Box>
  );
};

export default GradingAndAnalytics;
