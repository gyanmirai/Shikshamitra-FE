'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import { useSelector } from 'react-redux';
import { Box, Alert } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import AcademicDashboardExams from 'src/screens/academic/dashboard/components/AcademicDashboardExams';

const ExaminationDashboardExamlistComponent = (_props: TabComponentType) => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canViewSchedule = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.schedule}.View`
  );

  if (!canViewSchedule) {
    return <Alert severity="info">Schedule access is required to view upcoming exams.</Alert>;
  }

  return (
    <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
      <AcademicDashboardExams />
    </Box>
  );
};

export default ExaminationDashboardExamlistComponent;
