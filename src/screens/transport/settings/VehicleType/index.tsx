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
  const { yearId: academicYearId } = props;
  const query = useGetVehicleTypesQuery(academicYearId ? { academicYearId } : skipToken);
  const [add] = useAddVehicleTypeMutation();
  const [update] = useUpdateVehicleTypeMutation();
  const [remove] = useDeleteVehicleTypeMutation();

  return (
    <VehicleSettingsScreen
      key={academicYearId}
      kind="vehicle"
      {...props}
      query={query}
      onAdd={(body) => add({ academicYearId, body }).unwrap()}
      onUpdate={(vehicleTypeId, body) => update({ vehicleTypeId, academicYearId, body }).unwrap()}
      onDelete={(vehicleTypeId, concurrencyStamp) =>
        remove({ vehicleTypeId, academicYearId, concurrencyStamp }).unwrap()
      }
    />
  );
}
