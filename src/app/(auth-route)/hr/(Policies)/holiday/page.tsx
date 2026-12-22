import { redirect } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';

export default function RetiredHolidayPage() {
  redirect(hrPaths.policies.calendars);
}
