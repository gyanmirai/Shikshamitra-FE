import React from 'react';
import DriverManagementScreen from 'src/screens/transport/DriverManagement';

const DriverManagement = async ({
  searchParams,
}: {
  searchParams: Promise<{
    staffId?: string | string[];
  }>;
}) => {
  const { staffId } = await searchParams;
  return (
    <DriverManagementScreen linkedStaffId={typeof staffId === 'string' ? staffId : undefined} />
  );
};
export default DriverManagement;
