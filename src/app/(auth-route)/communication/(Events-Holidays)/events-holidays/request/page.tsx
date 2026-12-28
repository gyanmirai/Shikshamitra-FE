import { redirect } from 'next/navigation';
import { calendarPaths } from 'src/constants/calendar-menu';

export default function RetiredCommunicationEventsAndHolidaysRequestPage() {
  redirect(calendarPaths.view);
}
