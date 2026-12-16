'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Button, Typography } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';

import DriverConductorForm from './Components/DriverConductorForm';
import DriverConductorTable from './Components/DriverManagementTable';

import type { IDriverConductor } from './Components/type';

function StaffWorkspace({
  academicMediumId,
  canAssignRoute,
}: {
  academicMediumId: string;
  canAssignRoute: boolean;
}) {
  const [editor, setEditor] = useState<IDriverConductor | 'new' | null>(null);
  const openEditor = () => setEditor('new');

  return (
    <>
      <CustomBreadcrumbs
        heading="Transport Staff"
        description="Manage drivers, conductors and their transport documents."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Transport Staff' }]}
        action={
          <Button
            variant="contained"
            startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            onClick={openEditor}
          >
            Add staff
          </Button>
        }
      />
      <DriverConductorTable
        academicMediumId={academicMediumId}
        canAssignRoute={canAssignRoute}
        onAdd={openEditor}
        onEdit={setEditor}
      />
      {editor && (
        <DriverConductorForm
          editData={editor === 'new' ? null : editor}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}

export default function DriverManagementScreen() {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const canAssignRoute = useSelector(
    (state: RootState) =>
      hasGrantedPermission(state.auth.permissions, transportPermissions.routeManagement) &&
      hasGrantedPermission(state.auth.permissions, transportPermissions.vehicleManagement)
  );

  return (
    <Box
      sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      {academicMediumId ? (
        <StaffWorkspace key={academicMediumId} {...{ academicMediumId, canAssignRoute }} />
      ) : (
        <>
          <CustomBreadcrumbs
            heading="Transport Staff"
            description="Manage drivers, conductors and their transport documents."
            links={[
              { name: 'Transport', href: transportPaths.dashboard },
              { name: 'Transport Staff' },
            ]}
          />
          <Typography role="status" color="text.secondary" sx={{ p: 2 }}>
            Select an academic medium to manage transport staff.
          </Typography>
        </>
      )}
    </Box>
  );
}
