'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useState, Suspense } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetTenantByIdQuery } from 'src/redux/tenant/tenantApi';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, Skeleton, CircularProgress } from '@mui/material';
import { useGetVehicleDetailsQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';
import {
  transportPaths,
  transportPermissions,
  transportVehicleSettings,
  registerVehiclePermission,
} from 'src/constants/transport-menu';

import VehicleViewDetails from './VehicleViewDetails';
import VehicleTableView from './Components/VehicleTableView';
import { TransportDrawer } from '../components/transport-form-drawer';
import { RegisterVehicleDrawer } from './VehicleFormComponent/register-vehicle-drawer';

type VehicleWorkspaceProps = {
  yearId?: string;
  showBreadCumb: boolean;
};

function VehicleWorkspace({ yearId, showBreadCumb }: VehicleWorkspaceProps) {
  const params = useSearchParams();
  const router = useRouter();
  const linkedVehicleId = params.get('vehicleId') || undefined;
  const linkedSection = params.get('section') ?? undefined;
  const linkedRegister = params.get('register') === '1';
  const linkedAction = params.get('action');
  const canRegister = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, registerVehiclePermission)
  );
  const canUpdateVehicle = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportPermissions.vehicleManagement)
  );
  const canCreateSeatLayout = useSelector(
    (state: RootState) =>
      hasGrantedPermission(
        state.auth.permissions,
        transportVehicleSettings.layouts.viewPermission
      ) &&
      hasGrantedPermission(state.auth.permissions, transportVehicleSettings.layouts.writePermission)
  );
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const [localDrawer, setDrawer] = useState<{ vehicleId?: string }>();
  const linkedEdit = Boolean(linkedVehicleId && linkedAction === 'edit' && canUpdateVehicle);
  const linkedMaintenance = Boolean(
    linkedVehicleId && linkedAction === 'maintenance' && canUpdateVehicle
  );
  const drawer =
    localDrawer ??
    (linkedEdit ? { vehicleId: linkedVehicleId } : linkedRegister && canRegister ? {} : undefined);
  const [viewVehicleId, setViewVehicleId] = useState<string>();
  const editingId = drawer?.vehicleId;
  const canOpenDrawer = drawer && (editingId ? canUpdateVehicle : canRegister);

  const { currentData: tenant } = useGetTenantByIdQuery(tenantId, {
    skip: !canOpenDrawer || !tenantId,
  });
  const vehicleDetails = useGetVehicleDetailsQuery(
    { vehicleId: editingId ?? '', academicYearId: yearId },
    { skip: !editingId || !yearId || !canUpdateVehicle }
  );

  const closeDrawer = () => {
    setDrawer(undefined);
    if (linkedRegister || linkedEdit || linkedMaintenance) {
      const next = new URLSearchParams(params.toString());
      next.delete('register');
      if (linkedEdit || linkedMaintenance) {
        next.delete('vehicleId');
        next.delete('section');
        next.delete('action');
      }
      router.replace(`${transportPaths.vehicleManagement}${next.size ? `?${next}` : ''}`, {
        scroll: false,
      });
    }
  };
  const displayedVehicleId =
    linkedEdit || linkedMaintenance ? viewVehicleId : (linkedVehicleId ?? viewVehicleId);
  const closeView = () => {
    setViewVehicleId(undefined);
    if (linkedVehicleId) {
      const next = new URLSearchParams(params.toString());
      next.delete('vehicleId');
      next.delete('section');
      next.delete('action');
      router.replace(
        `${transportPaths.vehicleManagement}${next.size ? `?${next.toString()}` : ''}`,
        { scroll: false }
      );
    }
  };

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
            yearId && (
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
        linkedMaintenanceVehicleId={linkedMaintenance ? linkedVehicleId : undefined}
        onCloseLinkedMaintenance={closeDrawer}
      />

      {displayedVehicleId && yearId && (
        <VehicleViewDetails
          key={`${displayedVehicleId}:${linkedSection ?? ''}`}
          vehicleId={displayedVehicleId}
          academicYearId={yearId}
          initialSection={linkedVehicleId ? linkedSection : undefined}
          onClose={closeView}
        />
      )}

      {canOpenDrawer &&
        yearId &&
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
            academicYearId={yearId}
            canCreateSeatLayout={canRegister && canCreateSeatLayout}
            schoolName={tenant?.extraProperties?.InstituteName || tenant?.name}
            editVehicle={editingId ? vehicleDetails.currentData : undefined}
            initialStep={
              linkedEdit
                ? linkedSection === 'documents'
                  ? 1
                  : linkedSection === 'compliance'
                    ? 2
                    : 0
                : 0
            }
            onClose={closeDrawer}
            onFinish={closeDrawer}
          />
        ))}
    </Box>
  );
}

export default function VehicleManagement({ showBreadCumb = true }: { showBreadCumb?: boolean }) {
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return (
    <Suspense fallback={<Skeleton variant="rounded" sx={{ height: 1 }} />}>
      <VehicleWorkspace key={yearId} yearId={yearId} showBreadCumb={showBreadCumb} />
    </Suspense>
  );
}
