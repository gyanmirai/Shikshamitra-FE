import { redirect } from 'next/navigation';
import { transportPaths } from 'src/constants/transport-menu';

export default function FuelTypeSetting() {
  redirect(transportPaths.settings.vehicleSettings);
}
