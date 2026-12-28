import { redirect } from 'next/navigation';
import { calendarPaths } from 'src/constants/calendar-menu';

export default function RetiredCommunicationEventsAndHolidaysPage() {
  redirect(calendarPaths.view);
}
