'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Typography } from '@mui/material';
import { transportPaths } from 'src/constants/transport-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import DriverConductorForm from './Components/DriverConductorForm';
import DriverConductorTable from './Components/DriverManagementTable';

import type { IDriverConductor } from './Components/type';

function StaffWorkspace({ academicMediumId }: { academicMediumId: string }) {
  const [editor, setEditor] = useState<IDriverConductor | null>(null);

  return (
    <>
      <DriverConductorTable academicMediumId={academicMediumId} onEdit={setEditor} />
      {editor && <DriverConductorForm editData={editor} onClose={() => setEditor(null)} />}
    </>
  );
}

export default function DriverManagementScreen() {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  return (
    <Box
      sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <CustomBreadcrumbs
        heading="Transport Staff"
        description="View drivers and conductors from the HR Staff Directory and manage their transport details."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Transport Staff' }]}
      />
      {academicMediumId ? (
        <StaffWorkspace key={academicMediumId} academicMediumId={academicMediumId} />
      ) : (
        <Typography role="status" color="text.secondary" sx={{ p: 2 }}>
          Select an academic medium to manage transport staff.
        </Typography>
      )}
    </Box>
  );
}
