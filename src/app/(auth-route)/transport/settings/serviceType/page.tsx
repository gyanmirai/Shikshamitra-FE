import type { LegacyVehicleSettingsPageProps } from 'src/screens/transport/settings/redirect-vehicle-setting';

import { redirectVehicleSetting } from 'src/screens/transport/settings/redirect-vehicle-setting';

export default async function ServiceTypeSetting({ searchParams }: LegacyVehicleSettingsPageProps) {
  return redirectVehicleSetting('servicing', await searchParams);
}
