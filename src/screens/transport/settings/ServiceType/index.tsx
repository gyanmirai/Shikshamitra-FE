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
  const { mediumId: academicMediumId } = props;
  const query = useGetServiceTypesQuery(academicMediumId ? { academicMediumId } : skipToken);
  const [add] = useAddServiceTypeMutation();
  const [update] = useUpdateServiceTypeMutation();
  const [remove] = useDeleteServiceTypeMutation();

  return (
    <VehicleSettingsScreen
      key={academicMediumId}
      kind="servicing"
      {...props}
      query={query}
      onAdd={(body) => add({ academicMediumId, body }).unwrap()}
      onUpdate={(servicingTypeId, body) =>
        update({ servicingTypeId, academicMediumId, body }).unwrap()
      }
      onDelete={(servicingTypeId) => remove({ servicingTypeId, academicMediumId }).unwrap()}
    />
  );
}
