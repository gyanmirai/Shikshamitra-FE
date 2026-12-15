import type { LegacyVehicleSettingsPageProps } from 'src/screens/transport/settings/redirect-vehicle-setting';

import { redirectVehicleSetting } from 'src/screens/transport/settings/redirect-vehicle-setting';

export default async function VehicleDocumentSetting({
  searchParams,
}: LegacyVehicleSettingsPageProps) {
  return redirectVehicleSetting('documents', await searchParams);
}
