'use client';

import React from 'react';
import { hrPermissions } from 'src/constants/hr-menus';
import PayrollHome from 'src/screens/hr/payroll/payroll-home/payroll-home';
import StudentPermissionGuard from 'src/components/student-permission-guard';

const Payroll = () => (
  <StudentPermissionGuard permissionKey={hrPermissions.payroll.overview}>
    <PayrollHome />
  </StudentPermissionGuard>
);

export default Payroll;
