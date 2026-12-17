import { communicationPaths } from 'src/constants/comminication-menu';
import GroupManagement from 'src/screens/calendar/GroupManagement';

const GroupManagementPage = () => (
  <GroupManagement
    moduleLink={{ name: 'Communication', href: communicationPaths.dashboard }}
    groupManagementPath={communicationPaths.groupManagement}
    exportLabel="Export"
  />
);

export default GroupManagementPage;
