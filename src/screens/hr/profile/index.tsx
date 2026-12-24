'use client';

import type { RootState } from 'src/redux/store';

import { Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { useCustomSearchParams } from 'src/hooks/use-search-param';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { EmployeeCard } from '../employee/employee-view';

const HrProfile = () => {
  const { getParam, setParam } = useCustomSearchParams();
  const { employee } = useSelector((store: RootState) => store.auth);
  return (
    <Box>
      <CustomBreadcrumbs hideRedundantLink heading="Profile" links={[{ name: 'Profile' }]} />
      <EmployeeCard employee={employee || {}} initialTab={getParam('tab') ?? undefined} setSearchParams={setParam} />
    </Box>
  );
};

export default HrProfile;
