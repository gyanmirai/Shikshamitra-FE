import React from 'react';
import LeaveCenter from 'src/screens/hr/leave-request/leave-center';
import { HrExportProvider } from 'src/screens/hr/components/hr-export-access';

const MyLeavePage = () => (
  <HrExportProvider>
    <LeaveCenter context="self" initialTab="balance" />
  </HrExportProvider>
);

export default MyLeavePage;
