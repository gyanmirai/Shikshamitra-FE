import { redirect } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';

export default function BiometricIntegrationBookmark() {
  redirect(hrPaths.attendance.biometricAttendance);
}
