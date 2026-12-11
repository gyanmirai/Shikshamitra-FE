import { calendarPaths } from 'src/constants/calendar-menu';
import GroupManagement from 'src/screens/calendar/GroupManagement';

const page = () => (
  <GroupManagement
    moduleLink={{ name: 'Calendar', href: calendarPaths.dashboard }}
    groupManagementPath={calendarPaths.groupManagement}
  />
);

export default page;
