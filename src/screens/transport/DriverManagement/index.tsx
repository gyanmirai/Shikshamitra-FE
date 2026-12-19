'use client';

import type { RootState } from 'src/redux/store';

import { useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Box, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { transportPaths } from 'src/constants/transport-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import DriverConductorForm from './Components/DriverConductorForm';
import DriverConductorTable from './Components/DriverManagementTable';

import type { IDriverConductor } from './Components/type';

type StaffProfileLink = {
  linkedStaffId?: string;
};

function StaffWorkspace({
  academicYearId,
  linkedStaffId,
}: StaffProfileLink & { academicYearId: string }) {
  const [editor, setEditor] = useState<IDriverConductor | null>(null);
  const router = useRouter();

  const closeLinkedProfile = useCallback(() => {
    router.replace(transportPaths.driverManagement, { scroll: false });
  }, [router]);

  return (
    <>
      <DriverConductorTable
        academicYearId={academicYearId}
        linkedStaffId={linkedStaffId}
        onCloseLinkedProfile={closeLinkedProfile}
        onEdit={setEditor}
      />
      {editor && <DriverConductorForm editData={editor} onClose={() => setEditor(null)} />}
    </>
  );
}

export default function DriverManagementScreen({ linkedStaffId }: StaffProfileLink = {}) {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return (
    <Box
      sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <CustomBreadcrumbs
        heading="Transport Staff"
        description="View drivers and conductors from the HR Staff Directory and manage their transport details."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Transport Staff' }]}
      />
      {academicYearId ? (
        <StaffWorkspace
          key={academicYearId}
          academicYearId={academicYearId}
          linkedStaffId={linkedStaffId}
        />
      ) : (
        <Typography role="status" color="text.secondary" sx={{ p: 2 }}>
          Select an academic year to manage transport staff.
        </Typography>
      )}
    </Box>
  );
}
