'use client';

import { skipToken } from '@reduxjs/toolkit/query';
import {
  useGetVehicleTypesQuery,
  useAddVehicleTypeMutation,
  useDeleteVehicleTypeMutation,
  useUpdateVehicleTypeMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import VehicleSettingsScreen from '../vehicle-settings-screen';

import type { VehicleSettingsCatalogProps } from '../vehicle-settings-screen';

export default function VehicleTypeSettingScreen(props: VehicleSettingsCatalogProps) {
  const { mediumId: academicMediumId } = props;
  const query = useGetVehicleTypesQuery(academicMediumId ? { academicMediumId } : skipToken);
  const [add] = useAddVehicleTypeMutation();
  const [update] = useUpdateVehicleTypeMutation();
  const [remove] = useDeleteVehicleTypeMutation();

  return (
    <VehicleSettingsScreen
      key={academicMediumId}
      kind="vehicle"
      {...props}
      query={query}
      onAdd={(body) => add({ academicMediumId, body }).unwrap()}
      onUpdate={(vehicleTypeId, body) => update({ vehicleTypeId, academicMediumId, body }).unwrap()}
      onDelete={(vehicleTypeId) => remove({ vehicleTypeId, academicMediumId }).unwrap()}
    />
  );
}
