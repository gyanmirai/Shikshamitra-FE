'use client';

import { skipToken } from '@reduxjs/toolkit/query';
import {
  useGetServiceTypesQuery,
  useAddServiceTypeMutation,
  useDeleteServiceTypeMutation,
  useUpdateServiceTypeMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import VehicleSettingsScreen from '../vehicle-settings-screen';

import type { VehicleSettingsCatalogProps } from '../vehicle-settings-screen';

export default function ServiceTypeSettingScreen(props: VehicleSettingsCatalogProps) {
  const { yearId: academicYearId } = props;
  const query = useGetServiceTypesQuery(academicYearId ? { academicYearId } : skipToken);
  const [add] = useAddServiceTypeMutation();
  const [update] = useUpdateServiceTypeMutation();
  const [remove] = useDeleteServiceTypeMutation();

  return (
    <VehicleSettingsScreen
      key={academicYearId}
      kind="servicing"
      {...props}
      query={query}
      onAdd={(body) => add({ academicYearId, body }).unwrap()}
      onUpdate={(servicingTypeId, body) =>
        update({ servicingTypeId, academicYearId, body }).unwrap()
      }
      onDelete={(servicingTypeId, concurrencyStamp) =>
        remove({ servicingTypeId, academicYearId, concurrencyStamp }).unwrap()
      }
    />
  );
}
