'use client';

import type { RootState } from 'src/redux/store';

import { Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { EmployeeCard } from '../employee/employee-view';

const HrProfile = () => {
  const { employee } = useSelector((store: RootState) => store.auth);
  return (
    <Box>
      <CustomBreadcrumbs hideRedundantLink heading="Profile" links={[{ name: 'Profile' }]} />
      <EmployeeCard employee={employee || {}} setSearchParams={() => {}} />
    </Box>
  );
};

export default HrProfile;
