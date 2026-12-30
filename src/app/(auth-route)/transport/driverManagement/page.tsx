import React from 'react';
import DriverManagementScreen from 'src/screens/transport/DriverManagement';

const DriverManagement = async ({
  searchParams,
}: {
  searchParams: Promise<{
    staffId?: string | string[];
    action?: string | string[];
  }>;
}) => {
  const { staffId, action } = await searchParams;
  return (
    <DriverManagementScreen
      linkedStaffId={typeof staffId === 'string' ? staffId : undefined}
      linkedAction={typeof action === 'string' ? action : undefined}
    />
  );
};
export default DriverManagement;
