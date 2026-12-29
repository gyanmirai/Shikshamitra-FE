import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';

import { useState } from 'react';
import { Box } from '@mui/system';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Avatar, Typography } from '@mui/material';
import CustomDialog from 'src/components/customDialog';
import { useDispatch, useSelector } from 'react-redux';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetVehicleManagementDataQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import AddMaintenanceForm from './AddMaintenanceForm';
import ChangeVehicleStatusForm from './VehicleChangeStatus';
import { VehicleStatusType, VehicleStatusOptions, VehicleStatusTypeColors } from './type';

import type { IVehicleData } from './type';

const vehicleStatusActionIcons: Record<VehicleStatusType, string> = {
  [VehicleStatusType.Active]: 'mdi:pause-circle-outline',
  [VehicleStatusType.Inactive]: 'mdi:check-circle-outline',
  [VehicleStatusType.Maintenance]: GlobalIcons.refresh,
};

interface VehicleTableViewProps {
  onEdit?: (row: IVehicleData) => void;
  onView: (row: IVehicleData) => void;
  linkedMaintenanceVehicleId?: string;
  onCloseLinkedMaintenance?: () => void;
}

const VehicleTableView = ({
  onEdit,
  onView,
  linkedMaintenanceVehicleId,
  onCloseLinkedMaintenance,
}: VehicleTableViewProps) => {
  const dispatch = useDispatch();
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { data, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetVehicleManagementDataQuery,
    params: { academicYearId: currentYear?.id, pageNumber: 1, pageSize: 100 },
    options: { skip: !currentYear?.id },
  });
  const maintainDialog = useBoolean();
  const changeStatusDialog = useBoolean();

  const [selectedVehicle, setSelectedVehicle] = useState<IVehicleData | null>(null);
  const linkedMaintenance = Boolean(onEdit && linkedMaintenanceVehicleId);

  const handleClose = (_e: any, isSubmit?: boolean) => {
    if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
      maintainDialog.onFalse();
      changeStatusDialog.onFalse();
      setSelectedVehicle(null);
      dispatch(setIsChanges(false));
      if (linkedMaintenance) onCloseLinkedMaintenance?.();
    } else if (!isChanges) {
      maintainDialog.onFalse();
      changeStatusDialog.onFalse();
      setSelectedVehicle(null);
      if (linkedMaintenance) onCloseLinkedMaintenance?.();
    }
  };

  return (
    <>
      <CustomizableTable
        tableId="vehicle-management-table"
        noDataText={
          currentYear?.id ? 'No Vehicle Records Found' : 'Select an academic year to view vehicles.'
        }
        isLoading={isLoading}
        getRowAction={(row) => ({
          label: `View vehicle ${row.regNo || row.registrationNo}`,
          onClick: () => onView(row as IVehicleData),
        })}
        columns={[
          {
            id: 'regNo',
            label: 'Reg No.',
            align: 'left',
            minWidth: '170px',
            sticky: true,
            rowHeader: true,
            render: (value, row) => (
              <Box display="flex" alignItems="center" gap={1}>
                <Avatar
                  src={row.imageUrl || '/static/vehicle/bus-1.png'}
                  sx={{ width: 32, height: 32 }}
                  variant="rounded"
                />
                {value}
              </Box>
            ),
          },
          { id: 'vehicleType', label: 'Vehicle Type', align: 'left', minWidth: '140px' },
          {
            id: 'capacity',
            label: 'Capacity',
            align: 'left',
            minWidth: '100px',
            filterType: 'number',
          },
          {
            id: 'seatLayoutName',
            label: 'Seat Layout',
            minWidth: 150,
            render: (value) =>
              value === 'Pending' ? <Label color="default">Pending</Label> : value,
          },
          { id: 'route', label: 'Route', align: 'left', minWidth: '120px' },
          { id: 'driver', label: 'Driver', align: 'left', minWidth: '150px' },
          { id: 'conductorName', label: 'Conductor', align: 'left', minWidth: '170px' },
          {
            id: 'insuranceExpiry',
            label: 'Insurance Expiry',
            align: 'left',
            minWidth: '160px',
            filterType: 'date',
          },
          {
            id: 'status',
            label: 'Status',
            align: 'left',
            filterType: 'enum',
            enumOptions: VehicleStatusOptions,
            sticky: true,
            render(value, row) {
              const color = VehicleStatusTypeColors[value as VehicleStatusType] as LabelColor;
              return (
                <Label
                  color={
                    color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'
                  }
                >
                  {VehicleStatusType[value as VehicleStatusType]}
                </Label>
              );
            },
          },
          {
            id: 'actions',
            label: 'Actions',
            align: 'left',
            isSort: false,
            isFilter: false,
            minWidth: 168,
            sticky: true,
            stickyPosition: 'right',
            stickyOnMobile: false,
            excludeFromExport: true,
            render(_value, row) {
              if (!onEdit) return null;
              const vehicle = row as IVehicleData;
              const registration = row.regNo || vehicle.registrationNo;
              return (
                <AdaptiveThreeDotsActions
                  sx={{ justifyContent: 'flex-start' }}
                  moreLabel={`More actions for ${registration}`}
                  actions={[
                    {
                      id: 'edit',
                      label: 'Edit',
                      ariaLabel: `Edit vehicle ${registration}`,
                      icon: GlobalIcons.edit,
                      onClick: () => onEdit(vehicle),
                    },
                    {
                      id: 'maintenance',
                      label: 'Add Maintenance Record',
                      ariaLabel: `Add maintenance record for ${registration}`,
                      icon: GlobalIcons.maintenanceIcon,
                      onClick: () => {
                        setSelectedVehicle(vehicle);
                        maintainDialog.onTrue();
                      },
                    },
                    {
                      id: 'status',
                      label: 'Change Status',
                      ariaLabel: `Change status for ${registration}`,
                      icon: vehicleStatusActionIcons[vehicle.status] ?? GlobalIcons.refresh,
                      onClick: () => {
                        setSelectedVehicle(vehicle);
                        changeStatusDialog.onTrue();
                      },
                    },
                  ]}
                />
              );
            },
          },
        ]}
        data={(data?.data || []).map((vehicle: IVehicleData) => ({
          ...vehicle,
          seatLayoutName: vehicle.seatLayout?.templateName ?? 'Pending',
        }))}
      />

      <CustomDialog
        open={maintainDialog.value || linkedMaintenance}
        handleClose={() => {
          maintainDialog.onFalse();
          setSelectedVehicle(null);
          if (linkedMaintenance) onCloseLinkedMaintenance?.();
        }}
        maxWidth="sm"
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">Add Maintenance Record</Typography>
            <CustomTooltip
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title="This modal allows users to add maintenance logs for a particular vehicle by recording necessary details. It helps in tracking service history and ensuring vehicle safety and reliability."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        <AddMaintenanceForm
          open={maintainDialog.value || linkedMaintenance}
          onClose={handleClose}
          vehicleId={linkedMaintenance ? linkedMaintenanceVehicleId! : selectedVehicle?.id || ''}
        />
      </CustomDialog>

      <CustomDialog
        open={changeStatusDialog.value}
        handleClose={() => {
          changeStatusDialog.onFalse();
          setSelectedVehicle(null);
        }}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">Change Status</Typography>
            <CustomTooltip
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title="Change the vehicle's availability in the fleet."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        <ChangeVehicleStatusForm
          isOpen={changeStatusDialog.value}
          onClose={handleClose}
          vehicleData={selectedVehicle}
          vehicleId={selectedVehicle?.id}
        />
      </CustomDialog>
    </>
  );
};

export default VehicleTableView;
