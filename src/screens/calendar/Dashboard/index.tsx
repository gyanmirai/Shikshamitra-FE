'use client';

import React from 'react';
import { Box } from '@mui/material';
import { useSelector } from 'react-redux';

import AdminDashboard from './admin';
import PrincipalDashboard from './principal';
import { CalendarYearRequired } from '../calendar-year-required';

const CalendarDashboard = () => {
  const { employee } = useSelector((state: any) => state.auth);
  const role = employee?.role?.name;

  return (
    <Box>
      <CalendarYearRequired>
        {role === 'Principal' ? <PrincipalDashboard /> : <AdminDashboard />}
      </CalendarYearRequired>
    </Box>
  );
};

export default CalendarDashboard;
