'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetTenantByIdQuery } from 'src/redux/tenant/tenantApi';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, CircularProgress } from '@mui/material';
import { useGetVehicleDetailsQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';
import {
  transportPaths,
  transportPermissions,
  registerVehiclePermission,
} from 'src/constants/transport-menu';

import VehicleViewDetails from './VehicleViewDetails';
import VehicleTableView from './Components/VehicleTableView';
import { TransportDrawer } from '../components/transport-form-drawer';
import { RegisterVehicleDrawer } from './VehicleFormComponent/register-vehicle-drawer';

type VehicleWorkspaceProps = {
  mediumId?: string;
  showBreadCumb: boolean;
};

function VehicleWorkspace({ mediumId, showBreadCumb }: VehicleWorkspaceProps) {
  const canRegister = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, registerVehiclePermission)
  );
  const canUpdateVehicle = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportPermissions.vehicleManagement)
  );
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const [drawer, setDrawer] = useState<{ vehicleId?: string }>();
  const [viewVehicleId, setViewVehicleId] = useState<string>();
  const editingId = drawer?.vehicleId;
  const canOpenDrawer = drawer && (editingId ? canUpdateVehicle : canRegister);

  const { currentData: tenant } = useGetTenantByIdQuery(tenantId, {
    skip: !canOpenDrawer || !tenantId,
  });
  const vehicleDetails = useGetVehicleDetailsQuery(
    { vehicleId: editingId ?? '', academicMediumId: mediumId },
    { skip: !editingId || !mediumId || !canUpdateVehicle }
  );

  const closeDrawer = () => setDrawer(undefined);

  return (
    <Box height="100%" display="flex" flexDirection="column">
      {showBreadCumb && (
        <CustomBreadcrumbs
          heading="Vehicle Management"
          description="Register vehicles and manage the school fleet."
          links={[
            { name: 'Transport', href: transportPaths.dashboard },
            { name: 'Vehicle Management' },
          ]}
          action={
            canRegister &&
            mediumId && (
              <Button
                startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                variant="contained"
                size="small"
                onClick={() => setDrawer({})}
              >
                Register Vehicle
              </Button>
            )
          }
        />
      )}

      <VehicleTableView
        onEdit={canUpdateVehicle ? (vehicle) => setDrawer({ vehicleId: vehicle.id }) : undefined}
        onView={(vehicle) => setViewVehicleId(vehicle.id)}
      />

      {viewVehicleId && mediumId && (
        <VehicleViewDetails
          key={viewVehicleId}
          vehicleId={viewVehicleId}
          academicMediumId={mediumId}
          onClose={() => setViewVehicleId(undefined)}
        />
      )}

      {canOpenDrawer &&
        mediumId &&
        (editingId && !vehicleDetails.currentData ? (
          <TransportDrawer
            wide
            title="Edit Vehicle"
            description="Update the saved vehicle and its records."
            onClose={closeDrawer}
          >
            <Box sx={{ p: 3 }}>
              {vehicleDetails.isError ? (
                <Alert
                  severity="error"
                  action={
                    <Button color="inherit" size="small" onClick={() => vehicleDetails.refetch()}>
                      Retry
                    </Button>
                  }
                >
                  Vehicle details could not load.
                </Alert>
              ) : (
                <Stack alignItems="center" sx={{ py: 4 }}>
                  <CircularProgress size={24} aria-label="Loading vehicle details" />
                </Stack>
              )}
            </Box>
          </TransportDrawer>
        ) : (
          <RegisterVehicleDrawer
            key={editingId ?? 'new-vehicle'}
            academicMediumId={mediumId}
            schoolName={tenant?.extraProperties?.InstituteName || tenant?.name}
            editVehicle={editingId ? vehicleDetails.currentData : undefined}
            onClose={closeDrawer}
            onFinish={closeDrawer}
          />
        ))}
    </Box>
  );
}

export default function VehicleManagement({ showBreadCumb = true }: { showBreadCumb?: boolean }) {
  const mediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  return <VehicleWorkspace key={mediumId} mediumId={mediumId} showBreadCumb={showBreadCumb} />;
}
