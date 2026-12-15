import type { LegacyVehicleSettingsPageProps } from 'src/screens/transport/settings/redirect-vehicle-setting';

import { redirectVehicleSetting } from 'src/screens/transport/settings/redirect-vehicle-setting';

export default async function VehicleTypeSetting({ searchParams }: LegacyVehicleSettingsPageProps) {
  return redirectVehicleSetting('vehicle', await searchParams);
}
