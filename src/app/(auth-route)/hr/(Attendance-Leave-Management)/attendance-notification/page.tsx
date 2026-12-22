import { redirect } from 'next/navigation';
import { hrPaths } from 'src/constants/hr-menus';

export default function AttendanceNotificationBookmark() {
  redirect(`${hrPaths.notification}?tab=attendanceLeave`);
}
