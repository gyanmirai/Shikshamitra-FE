import { redirect } from 'next/navigation';
import { transportVehicleSettings } from 'src/constants/transport-menu';

type LegacySearchParams = Record<string, string | string[] | undefined>;

export type LegacyVehicleSettingsPageProps = { searchParams: Promise<LegacySearchParams> };

export function redirectVehicleSetting(
  kind: keyof typeof transportVehicleSettings,
  searchParams: LegacySearchParams
): never {
  const [path, tabQuery] = transportVehicleSettings[kind].path.split('?');
  const query = new URLSearchParams(tabQuery);
  Object.entries(searchParams).forEach(([name, value]) => {
    if (name !== 'tab' && typeof value === 'string') query.set(name, value);
  });
  redirect(`${path}?${query}`);
}
